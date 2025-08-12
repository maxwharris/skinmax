import { useState, useEffect } from 'react';
import CommentItem from './CommentItem';
import CommentForm from './CommentForm';

export default function CommentSection({ targetType, targetId, user }) {
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pagination, setPagination] = useState({
    offset: 0,
    limit: 10,
    total: 0
  });

  useEffect(() => {
    fetchComments();
  }, [targetType, targetId, pagination.offset]);

  const fetchComments = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch(
        `http://localhost:3001/api/comments/${targetType}/${targetId}?limit=${pagination.limit}&offset=${pagination.offset}`,
        { credentials: 'include' }
      );

      if (response.ok) {
        const data = await response.json();
        setComments(data.comments || []);
        setPagination(prev => ({
          ...prev,
          total: data.total || 0
        }));
      } else {
        const errorData = await response.json();
        setError(errorData.message || 'Failed to load comments');
      }
    } catch (error) {
      console.error('Error fetching comments:', error);
      setError('Failed to load comments');
    } finally {
      setLoading(false);
    }
  };

  const handleCommentAdded = (newComment) => {
    setComments(prev => [newComment, ...prev]);
    setPagination(prev => ({
      ...prev,
      total: prev.total + 1
    }));
  };

  const handleCommentDeleted = (commentId) => {
    setComments(prev => prev.filter(comment => comment.id !== commentId));
    setPagination(prev => ({
      ...prev,
      total: prev.total - 1
    }));
  };

  const loadMoreComments = () => {
    setPagination(prev => ({
      ...prev,
      offset: prev.offset + prev.limit
    }));
  };

  const canLoadMore = pagination.offset + pagination.limit < pagination.total;

  return (
    <div className="comment-section">
      <div className="comment-section-header">
        <h3>Comments ({pagination.total})</h3>
      </div>

      {/* Comment Form - only show if user is authenticated and not commenting on own profile */}
      {user && !(targetType === 'profile' && targetId === user.steam_id) && (
        <div className="comment-form-container">
          <CommentForm
            targetType={targetType}
            targetId={targetId}
            user={user}
            onCommentAdded={handleCommentAdded}
          />
        </div>
      )}

      {/* Comments List */}
      <div className="comments-list">
        {loading && pagination.offset === 0 ? (
          <div className="loading-container">
            <div className="loading-spinner">
              <span style={{color: 'white', fontSize: '1.5rem'}}>💬</span>
            </div>
            <p className="loading-text">Loading comments...</p>
          </div>
        ) : error ? (
          <div className="error-container">
            <div className="error-icon">
              <span>⚠️</span>
            </div>
            <p className="error-message">{error}</p>
            <button onClick={fetchComments} className="btn btn-secondary">
              Try Again
            </button>
          </div>
        ) : comments.length > 0 ? (
          <>
            {comments.map(comment => (
              <CommentItem
                key={comment.id}
                comment={comment}
                currentUser={user}
                onCommentDeleted={handleCommentDeleted}
              />
            ))}
            
            {canLoadMore && (
              <div className="load-more-container">
                <button 
                  onClick={loadMoreComments}
                  className="btn btn-secondary"
                  disabled={loading}
                >
                  {loading ? 'Loading...' : 'Load More Comments'}
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="empty-comments">
            <div className="empty-icon">
              <span>💬</span>
            </div>
            <h4>No comments yet</h4>
            <p>
              {targetType === 'profile' 
                ? 'Be the first to leave a comment on this profile!'
                : 'Be the first to comment on this listing!'
              }
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
