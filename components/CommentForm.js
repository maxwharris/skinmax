import { useState } from 'react';

export default function CommentForm({ targetType, targetId, user, onCommentAdded }) {
  const [content, setContent] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!content.trim()) {
      setError('Please enter a comment');
      return;
    }

    if (content.trim().length > 1000) {
      setError('Comment is too long (max 1000 characters)');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const response = await fetch('http://localhost:3001/api/comments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          targetType,
          targetId,
          content: content.trim()
        })
      });

      if (response.ok) {
        const data = await response.json();
        onCommentAdded(data.comment);
        setContent('');
        setError(null);
      } else {
        const errorData = await response.json();
        setError(errorData.message || 'Failed to post comment');
      }
    } catch (error) {
      console.error('Error posting comment:', error);
      setError('Failed to post comment');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="comment-form">
      <div className="comment-form-header">
        <div className="comment-form-author">
          {user.avatar && (
            <img 
              src={user.avatar} 
              alt={user.username}
              className="comment-form-avatar"
            />
          )}
          <span className="comment-form-username">{user.username}</span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="comment-form-content">
        <div className="comment-form-input">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={`Write a comment${targetType === 'profile' ? ' on this profile' : ' about this listing'}...`}
            className="comment-textarea"
            maxLength={1000}
            rows={3}
            disabled={isSubmitting}
          />
          <div className="comment-form-footer">
            <div className="comment-form-info">
              <span className="character-count">
                {content.length}/1000
              </span>
              {error && (
                <span className="comment-error">{error}</span>
              )}
            </div>
            <button 
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={isSubmitting || !content.trim()}
            >
              {isSubmitting ? 'Posting...' : 'Post Comment'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
