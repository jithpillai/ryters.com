import Head from 'next/head';
import { useState, useEffect } from 'react';
import useAuth from '../hooks/useAuth'; // Assumes you create this hook

// This would be your main layout component
const Layout = ({ children }) => (
  <div className="min-h-screen bg-gray-50">
    <nav className="bg-white shadow-sm p-4">
      <div className="container mx-auto flex justify-between items-center">
        <h1 className="text-2xl font-bold text-blue-600">Ryters</h1>
        <div className="flex items-center space-x-4">
          <a href="/create" className="bg-blue-500 text-white px-4 py-2 rounded-lg hover:bg-blue-600">
            Create Post
          </a>
          <a href="/.auth/logout" className="text-gray-600 hover:text-black">
            Logout
          </a>
        </div>
      </div>
    </nav>
    <main className="container mx-auto p-4">{children}</main>
    {/* Example Bottom Nav for mobile */}
    <footer className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t p-4 flex justify-around">
       <a href="/" className="text-blue-600">Home</a>
       <a href="/create" className="text-gray-700">Create</a>
       <a href="/profile" className="text-gray-700">Profile</a>
    </footer>
  </div>
);

// Content Card Component
const ContentCard = ({ content }) => (
  <div className="bg-white rounded-lg shadow-md overflow-hidden transition-transform duration-300 hover:scale-[1.02]">
    <img 
      src={content.thumbnail_url || 'https://placehold.co/600x400/eee/ccc?text=No+Image'} 
      alt={content.title}
      className="w-full h-48 object-cover"
    />
    <div className="p-4">
      <span className="text-xs font-semibold uppercase text-blue-500">{content.type}</span>
      <h3 className="text-xl font-bold mt-1 mb-2 truncate">{content.title}</h3>
      <p className="text-gray-600 text-sm">By {content.authorName}</p>
      {/* Add Like/Comment count here later */}
    </div>
  </div>
);

// Main Page Component
export default function Home() {
  const { user, loading } = useAuth(); // Get auth status
  const [content, setContent] = useState([]);
  const [isLoadingContent, setIsLoadingContent] = useState(true);

  useEffect(() => {
    const fetchContent = async () => {
      try {
        // Use the API URL from environment variables
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || '';
        const res = await fetch(`${apiUrl}/api/content`, { credentials: 'include' });
        
        if (!res.ok) {
          throw new Error('Failed to fetch content');
        }
        
        const data = await res.json();
        if (data.success) {
          setContent(data.data);
        }
      } catch (error) {
        console.error(error);
      } finally {
        setIsLoadingContent(false);
      }
    };

    fetchContent();
  }, []);

  if (loading) {
    return <Layout><div className="text-center p-10">Loading session...</div></Layout>;
  }

  return (
    <Layout>
      <Head>
        <title>Dashboard - Ryters</title>
      </Head>
      
      <div className="mb-6">
        <h2 className="text-3xl font-bold mb-2">Welcome{user ? `, ${user.name}` : ''}!</h2>
        <p className="text-lg text-gray-700">Discover the latest content from our community.</p>
      </div>
      
      {/* Add Category/Tag Filters Here */}
      <div className="mb-6 flex space-x-2">
        <button className="bg-blue-500 text-white px-4 py-2 rounded-full text-sm">All</button>
        <button className="bg-white border text-gray-700 px-4 py-2 rounded-full text-sm">News</button>
        <button className="bg-white border text-gray-700 px-4 py-2 rounded-full text-sm">Reviews</button>
        <button className="bg-white border text-gray-700 px-4 py-2 rounded-full text-sm">Stories</button>
      </div>

      {/* Content Grid */}
      {isLoadingContent ? (
        <div className="text-center">Loading content...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {content.map((item) => (
            <a href={`/content/${item.slug}`} key={item.id}>
              <ContentCard content={item} />
            </a>
          ))}
        </div>
      )}
    </Layout>
  );
}
