import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';

// Define the Cloudflare Bindings
export type Bindings = {
  DB: D1Database;
  R2_THUMBNAILS: R2Bucket;
  KV_CACHE: KVNamespace;
};

const app = new Hono<{ Bindings: Bindings }>();

// --- CORS ---
// Allow requests from our Next.js frontend
app.use(
  '*',
  cors({
    origin: 'https://ryters.yourdomain.com', // <-- IMPORTANT: Change to your frontend domain
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  })
);

// --- AUTH MIDDLEWARE (CONCEPT) ---
// This is a conceptual middleware. In a real app, you'd verify the 'CF_App_Token' JWT.
// For now, we'll just simulate getting a user ID.
// You would use a library like `jose` to verify the JWT against your Access app's public key.
const authMiddleware = async (c, next) => {
  // 1. Get the JWT from the cookie
  // const token = c.req.cookie('CF_App_Token');
  // if (!token) return c.json({ error: 'Not authenticated' }, 401);

  // 2. Verify the JWT (pseudo-code)
  // const userPayload = await verifyJwt(token, c.env.ACCESS_PUBLIC_KEY);
  // if (!userPayload) return c.json({ error: 'Invalid token' }, 401);

  // 3. Simple Mock for this example:
  const mockUser = {
    id: 'google-1234567890', // This would come from the JWT 'sub' or 'email'
    email: 'user@example.com',
    name: 'Demo User',
  };

  // 4. Find or create user in D1
  try {
    let { results } = await c.env.DB.prepare(
      'SELECT * FROM users WHERE id = ?'
    ).bind(mockUser.id).all();

    if (results.length === 0) {
      // User not in DB, create them
      await c.env.DB.prepare(
        'INSERT INTO users (id, email, name) VALUES (?, ?, ?)'
      ).bind(mockUser.id, mockUser.email, mockUser.name).run();
    }
    // Attach user to the context
    c.set('user', mockUser);
    await next();
  } catch (e: any) {
    return c.json({ error: 'Database error', message: e.message }, 500);
  }
};

// --- API ROUTES ---

// GET /api/content - Get all published content (for dashboard)
app.get('/api/content', async (c) => {
  try {
    const { results } = await c.env.DB.prepare(
      `SELECT c.*, u.name as authorName 
       FROM content c 
       JOIN users u ON c.author_id = u.id
       WHERE c.status = 'published' AND c.visibility = 'public'
       ORDER BY c.created_at DESC`
    ).all();
    return c.json({ success: true, data: results });
  } catch (e: any) {
    return c.json({ error: 'Failed to fetch content', message: e.message }, 500);
  }
});

// POST /api/content - Create new content (requires auth)
app.post('/api/content', authMiddleware, async (c) => {
  const user = c.get('user');
  const body = await c.req.json();

  // 1. Basic Validation
  if (!body.title || !body.type) {
    return c.json({ error: 'Missing required fields: title, type' }, 400);
  }

  // 2. Create slug
  const slug = body.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const contentId = crypto.randomUUID();

  // 3. Use a D1 transaction
  const batch = [
    c.env.DB.prepare(
      `INSERT INTO content (id, type, title, slug, body, thumbnail_url, author_id, status, visibility)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      contentId,
      body.type,
      body.title,
      `${slug}-${contentId.slice(0, 4)}`, // Add short ID to slug for uniqueness
      body.body || null,
      body.thumbnail_url || null,
      user.id,
      body.status || 'draft',
      body.visibility || 'public'
    ),
  ];

  // 4. If it's a review, add to review_meta table
  if (body.type === 'review' && body.rating) {
    if (body.body.length > 500) { // Example: Enforce review length
       return c.json({ error: 'Review body must be 500 characters or less' }, 400);
    }
    batch.push(
      c.env.DB.prepare(
        'INSERT INTO review_meta (content_id, rating) VALUES (?, ?)'
      ).bind(contentId, body.rating)
    );
  }
  
  try {
    await c.env.DB.batch(batch);
    return c.json({ success: true, id: contentId }, 201);
  } catch (e: any) {
    return c.json({ error: 'Failed to create content', message: e.message }, 500);
  }
});

// GET /api/generate-upload-url - Get a presigned URL to upload a thumbnail to R2
app.get('/api/generate-upload-url', authMiddleware, async (c) => {
  const user = c.get('user');
  const { fileName, contentType } = c.req.query();

  if (!fileName || !contentType) {
    return c.json({ error: 'Missing query params: fileName, contentType' }, 400);
  }
  
  // 1. Create an S3 client configured for R2
  const r2Client = new S3Client({
    region: 'auto',
    endpoint: `https://<YOUR_ACCOUNT_ID>.r2.cloudflarestorage.com`, // <-- Add R2 endpoint
    credentials: {
      accessKeyId: c.env.R2_ACCESS_KEY_ID, // <-- Add R2 Access Key
      secretAccessKey: c.env.R2_SECRET_ACCESS_KEY, // <-- Add R2 Secret Key
    },
  });

  // 2. Create a unique object key
  const objectKey = `thumbnails/${user.id}/${crypto.randomUUID()}-${fileName}`;

  // 3. Create the presigned URL
  const command = new PutObjectCommand({
    Bucket: c.env.R2_THUMBNAILS.bucketName,
    Key: objectKey,
    ContentType: contentType,
  });

  try {
    const signedUrl = await getSignedUrl(r2Client, command, {
      expiresIn: 300, // 5 minutes
    });
    
    // This is the final public URL after upload
    const publicUrl = `https://<YOUR_R2_PUBLIC_DOMAIN>/${objectKey}`; // <-- Add R2 public domain

    return c.json({
      success: true,
      uploadUrl: signedUrl, // URL to PUT the file to
      publicUrl: publicUrl, // URL to save in D1
    });
  } catch (e: any) {
    return c.json({ error: 'Failed to create signed URL', message: e.message }, 500);
  }
});

export default app;
