import { useState } from 'react';

// A simple star rating component
const StarRating = ({ rating, setRating }) => {
  return (
    <div className="flex space-x-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <svg
          key={star}
          onClick={() => setRating(star)}
          className={`w-8 h-8 cursor-pointer ${
            rating >= star ? 'text-yellow-400' : 'text-gray-300'
          }`}
          fill="currentColor"
          viewBox="0 0 20 20"
        >
          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.957a1 1 0 00.95.69h4.162c.969 0 1.371 1.24.588 1.81l-3.368 2.446a1 1 0 00-.364 1.118l1.286 3.957c.3.921-.755 1.688-1.54 1.118l-3.368-2.446a1 1 0 00-1.176 0l-3.368 2.446c-.784.57-1.838-.197-1.54-1.118l1.286-3.957a1 1 0 00-.364-1.118L2.06 9.384c-.783-.57-.38-1.81.588-1.81h4.162a1 1 0 00.95-.69L9.049 2.927z" />
        </svg>
      ))}
    </div>
  );
};


export default function CreateContentForm() {
  const [contentType, setContentType] = useState('blog');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [rating, setRating] = useState(0); // For reviews
  const [thumbnailFile, setThumbnailFile] = useState(null);
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [status, setStatus] = useState('draft');
  const [visibility, setVisibility] = useState('public');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setThumbnailFile(e.target.files[0]);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    let finalThumbnailUrl = '';

    // 1. If file exists, upload to R2
    if (thumbnailFile) {
      try {
        // 1a. Get presigned URL from our API
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || '';
        const res = await fetch(
          `${apiUrl}/api/generate-upload-url?fileName=${thumbnailFile.name}&contentType=${thumbnailFile.type}`,
          { credentials: 'include' }
        );
        const { success, uploadUrl, publicUrl, error: uploadError } = await res.json();

        if (!success) throw new Error(uploadError || 'Failed to get upload URL');

        // 1b. PUT the file directly to R2
        await fetch(uploadUrl, {
          method: 'PUT',
          body: thumbnailFile,
          headers: {
            'Content-Type': thumbnailFile.type,
          },
        });
        
        finalThumbnailUrl = publicUrl; // Save this URL
      } catch (err: any) {
        setError(`File upload failed: ${err.message}`);
        setIsLoading(false);
        return;
      }
    }
    
    // 2. Submit content to our D1 API
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || '';
      const payload = {
        title,
        type: contentType,
        body,
        status,
        visibility,
        thumbnail_url: finalThumbnailUrl,
        ...(contentType === 'review' && { rating }), // Add rating if it's a review
      };

      const res = await fetch(`${apiUrl}/api/content`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to create post');
      }
      
      // Success! Redirect to the new post (or dashboard)
      // router.push(`/content/${data.id}`); // (if you useNextRouter)
      alert('Post created successfully!');
      window.location.href = '/'; // Simple redirect

    } catch (err: any) {
      setError(`Failed to create post: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl mx-auto bg-white p-8 rounded-lg shadow-md space-y-6">
      <h2 className="text-2xl font-bold">Create New Content</h2>
      
      {error && <div className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4">{error}</div>}

      <div>
        <label htmlFor="contentType" className="block text-sm font-medium text-gray-700">Content Type</label>
        <select
          id="contentType"
          value={contentType}
          onChange={(e) => setContentType(e.target.value)}
          className="mt-1 block w-full p-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
        >
          <option value="blog">Blog</option>
          <option value="news">News</option>
          <option value="story">Story</option>
          <option value="poem">Poem</option>
          <option value="novel">Novel</option>
          <option value="review">Review</option>
        </select>
      </div>

      <div>
        <label htmlFor="title" className="block text-sm font-medium text-gray-700">Title</label>
        <input
          type="text"
          id="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="mt-1 block w-full p-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
          required
        />
      </div>

      {/* Conditional Fields for Review */}
      {contentType === 'review' && (
        <div className="p-4 border border-blue-100 rounded-md bg-blue-50">
          <label className="block text-sm font-medium text-gray-700 mb-2">Star Rating</label>
          <StarRating rating={rating} setRating={setRating} />
          <p className="text-xs text-gray-600 mt-4">Review body has a 500 character limit.</p>
        </div>
      )}

      <div>
        <label htmlFor="body" className="block text-sm font-medium text-gray-700">
          {contentType === 'review' ? 'Review Description' : 'Body'}
        </label>
        <textarea
          id="body"
          rows={contentType === 'review' ? 5 : 15}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          className="mt-1 block w-full p-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
          maxLength={contentType === 'review' ? 500 : undefined} // Enforce length limit for reviews
        />
        {contentType === 'review' && (
           <p className="text-xs text-gray-600 mt-1 text-right">{body.length} / 500</p>
        )}
      </div>

      <div>
        <label htmlFor="thumbnail" className="block text-sm font-medium text-gray-700">Thumbnail Image</label>
        <input
          type="file"
          id="thumbnail"
          accept="image/png, image/jpeg, image/gif"
          onChange={handleFileChange}
          className="mt-1 block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
        />
      </div>
      
      <div className="flex space-x-4">
        <div className="flex-1">
          <label htmlFor="visibility" className="block text-sm font-medium text-gray-700">Visibility</label>
          <select
            id="visibility"
            value={visibility}
            onChange={(e) => setVisibility(e.target.value)}
            className="mt-1 block w-full p-2 border border-gray-300 rounded-md shadow-sm"
          >
            <option value="public">Public (Visible to everyone)</option>
            <option value="private">Private (Visible only to you)</option>
          </select>
        </div>
        <div className="flex-1">
          <label htmlFor="status" className="block text-sm font-medium text-gray-700">Status</label>
          <select
            id="status"
            value={status}
            onChange={(e) => setStatus(e.g.target.value)}
            className="mt-1 block w-full p-2 border border-gray-300 rounded-md shadow-sm"
          >
            <option value="draft">Draft (Save as unpublished)</option>
            <option value="published">Publish (Make it live)</option>
          </select>
        </div>
      </div>

      <div className="pt-4 border-t">
        <button
          type="submit"
          disabled={isLoading}
          className="w-full bg-blue-600 text-white py-2 px-4 rounded-md shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
        >
          {isLoading ? (status === 'draft' ? 'Saving...' : 'Publishing...') : (status === 'draft' ? 'Save Draft' : 'Publish Content')}
        </button>
      </div>
    </form>
  );
}
