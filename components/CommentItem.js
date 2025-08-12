import { useState } from 'react';

export default function CommentItem({ comment, currentUser, onCommentDeleted }) {
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(comment.content);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  const isOwner = currentUser && currentUser.steam_id === comment.steam_id;

  const handleEdit = async () => {
    if (!editContent.trim()) return;

    setIsUpdating(true);
    try {
      const response = await fetch(`http://localhost:3001/api/comments/${comment.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ content: editContent.trim() })
      });

      if (response.ok) {
        comment.content = editContent.trim();
        setIsEditing(false);
      } else {
        const errorData = await response.json();
        alert(errorData.message || 'Failed to update comment');
      }
    } catch (error) {
      console.error('Error updating comment:', error);
      alert('Failed to update comment');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this comment?')) return;

    setIsDeleting(true);
    try {
      const response = await fetch(`http://localhost:3001/api/comments/${comment.id}`, {
        method: 'DELETE',
        credentials: 'include'
      });

      if (response.ok) {
        onCommentDeleted(comment.id);
      } else {
        const errorData = await response.json();
        alert(errorData.message || 'Failed to delete comment');
      }
    } catch (error) {
      console.error('Error deleting comment:', error);
      alert('Failed to delete comment');
    } finally {
      setIsDeleting(false);
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInSeconds = Math.floor((now - date) / 1000);

    if (diffInSeconds < 60) return 'just now';
    if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
    if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
    if (diffInSeconds < 604800) return `${Math.floor(diffInSeconds / 86400)}d ago`;
    
    return date.toLocaleDateString();
  };

  return (
    <div className="comment-item">
      <div className="comment-header">
        <div className="comment-author">
          {comment.avatar && (
            <img 
              src={comment.avatar} 
              alt={comment.username}
              className="comment-avatar"
            />
          )}
          <div className="comment-author-info">
            <span className="comment-username">{comment.username}</span>
            <span className="comment-date">{formatDate(comment.created_at)}</span>
            {comment.updated_at !== comment.created_at && (
              <span className="comment-edited">(edited)</span>
            )}
          </div>
        </div>
        
        {isOwner && (
          <div className="comment-actions">
            <button 
              onClick={() => setIsEditing(!isEditing)}
              className="comment-action-btn edit-btn"
              disabled={isDeleting}
            >
              {isEditing ? 'Cancel' : 'Edit'}
            </button>
            <button 
              onClick={handleDelete}
              className="comment-action-btn delete-btn"
              disabled={isDeleting || isUpdating}
            >
              {isDeleting ? 'Deleting...' : 'Delete'}
            </button>
          </div>
        )}
      </div>

      <div className="comment-content">
        {isEditing ? (
          <div className="comment-edit-form">
            <textarea
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              className="comment-edit-textarea"
              maxLength={1000}
              rows={3}
            />
            <div className="comment-edit-actions">
              <button 
                onClick={handleEdit}
                className="btn btn-primary btn-sm"
                disabled={isUpdating || !editContent.trim()}
              >
                {isUpdating ? 'Updating...' : 'Update'}
              </button>
              <span className="character-count">
                {editContent.length}/1000
              </span>
            </div>
          </div>
        ) : (
          <p className="comment-text">{comment.content}</p>
        )}
      </div>
    </div>
  );
}
