import { useState, useEffect } from 'react';

interface AccessUser {
  email: string;
  name: string;
  sub: string; // Subject ID, good for a primary key
  // ... other fields from JWT
}

interface AuthState {
  user: AccessUser | null;
  loading: boolean;
  error: Error | null;
}

/**
 * This hook checks the user's authentication status with Cloudflare Access.
 * It does this by calling a special endpoint that Access provides,
 * which returns the user's identity if they are logged in.
 */
export default function useAuth(): AuthState {
  const [user, setUser] = useState<AccessUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let isMounted = true;

    const fetchUser = async () => {
      try {
        // Cloudflare Access provides this endpoint on your domain.
        // It returns the user's identity JSON if they have a valid CF_App_Token cookie.
        // It will return a 401 or 403 if not logged in.
        const res = await fetch('/cdn-cgi/access/get-identity');

        if (!res.ok) {
          // User is not logged in
          if (isMounted) setUser(null);
          return;
        }

        const data: AccessUser = await res.json();
        
        if (isMounted) {
          // In a real app, you might want to simplify the user object
          // or just pass what you need, like email and name.
          setUser({
            email: data.email,
            name: data.name,
            sub: data.sub,
          });
        }
      } catch (err: any) {
        if (isMounted) setError(err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchUser();

    return () => {
      isMounted = false;
    };
  }, []);

  return { user, loading, error };
}
