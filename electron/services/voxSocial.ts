import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type {
  VoxAdminStats,
  VoxCollection,
  VoxComment,
  VoxConversation,
  VoxGroup,
  VoxGroupPost,
  VoxMessage,
  VoxNotification,
  VoxNotificationType,
  VoxPageEntity,
  VoxPagePost,
  VoxPersonalStats,
  VoxPost,
  VoxPostKind,
  VoxPostMedia,
  VoxPostStatus,
  VoxReport,
  VoxStory,
  VoxStoryGroup,
  VoxStoryKind,
  VoxUser,
  VoxVisibility,
} from '../../src/types/vox.js';

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, expectedHex] = stored.split(':');
  if (!salt || !expectedHex) return false;
  const actual = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function extractTagsAndMentions(text: string): { hashtags: string[]; mentions: string[] } {
  const hashtags = Array.from(
    new Set(
      (text.match(/#([\p{L}\p{N}_-]{2,40})/gu) ?? []).map((t) => t.slice(1).toLowerCase())
    )
  );
  const mentions = Array.from(
    new Set((text.match(/@([a-zA-Z0-9_.-]{2,32})/g) ?? []).map((m) => m.slice(1).toLowerCase()))
  );
  return { hashtags, mentions };
}

export class VoxSocialService {
  constructor(
    private db: DatabaseSync,
    private voxMediaDir: string
  ) {
    if (!fs.existsSync(voxMediaDir)) {
      fs.mkdirSync(voxMediaDir, { recursive: true });
    }
    this.migrate();
  }

  private migrate(): void {
    // Aucun compte par défaut n'est créé ici — la base utilisateurs démarre à zéro.
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS vox_users (
        id TEXT PRIMARY KEY,
        handle TEXT NOT NULL UNIQUE,
        display_name TEXT NOT NULL,
        email TEXT UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'user',
        bio TEXT NOT NULL DEFAULT '',
        country TEXT NOT NULL DEFAULT '',
        language TEXT NOT NULL DEFAULT 'fr',
        avatar_path TEXT,
        cover_path TEXT,
        is_suspended INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS vox_sessions (
        token TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        FOREIGN KEY (user_id) REFERENCES vox_users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS vox_follows (
        follower_id TEXT NOT NULL,
        following_id TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        PRIMARY KEY (follower_id, following_id),
        FOREIGN KEY (follower_id) REFERENCES vox_users(id) ON DELETE CASCADE,
        FOREIGN KEY (following_id) REFERENCES vox_users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS vox_posts (
        id TEXT PRIMARY KEY,
        author_id TEXT NOT NULL,
        kind TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'published',
        visibility TEXT NOT NULL DEFAULT 'public',
        title TEXT,
        body TEXT NOT NULL DEFAULT '',
        category TEXT NOT NULL DEFAULT 'Général',
        hashtags_json TEXT NOT NULL DEFAULT '[]',
        mentions_json TEXT NOT NULL DEFAULT '[]',
        allow_comments INTEGER NOT NULL DEFAULT 1,
        repost_of_id TEXT,
        language TEXT NOT NULL DEFAULT 'fr',
        country TEXT NOT NULL DEFAULT '',
        media_json TEXT NOT NULL DEFAULT '{}',
        moderation_status TEXT NOT NULL DEFAULT 'approved',
        shares_count INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        FOREIGN KEY (author_id) REFERENCES vox_users(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_vox_posts_created ON vox_posts(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_vox_posts_author ON vox_posts(author_id);

      CREATE TABLE IF NOT EXISTS vox_post_likes (
        post_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        PRIMARY KEY (post_id, user_id),
        FOREIGN KEY (post_id) REFERENCES vox_posts(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES vox_users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS vox_comments (
        id TEXT PRIMARY KEY,
        post_id TEXT NOT NULL,
        author_id TEXT NOT NULL,
        parent_id TEXT,
        body TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        is_removed INTEGER NOT NULL DEFAULT 0,
        FOREIGN KEY (post_id) REFERENCES vox_posts(id) ON DELETE CASCADE,
        FOREIGN KEY (author_id) REFERENCES vox_users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS vox_comment_likes (
        comment_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        PRIMARY KEY (comment_id, user_id),
        FOREIGN KEY (comment_id) REFERENCES vox_comments(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES vox_users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS vox_collections (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        name TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (user_id) REFERENCES vox_users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS vox_collection_items (
        collection_id TEXT NOT NULL,
        post_id TEXT NOT NULL,
        added_at INTEGER NOT NULL,
        PRIMARY KEY (collection_id, post_id),
        FOREIGN KEY (collection_id) REFERENCES vox_collections(id) ON DELETE CASCADE,
        FOREIGN KEY (post_id) REFERENCES vox_posts(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS vox_conversations (
        id TEXT PRIMARY KEY,
        kind TEXT NOT NULL DEFAULT 'direct',
        title TEXT,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS vox_conversation_members (
        conversation_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        archived INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (conversation_id, user_id),
        FOREIGN KEY (conversation_id) REFERENCES vox_conversations(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES vox_users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS vox_messages (
        id TEXT PRIMARY KEY,
        conversation_id TEXT NOT NULL,
        sender_id TEXT NOT NULL,
        body TEXT NOT NULL DEFAULT '',
        attachment_type TEXT NOT NULL DEFAULT 'none',
        attachment_path TEXT,
        shared_post_id TEXT,
        created_at INTEGER NOT NULL,
        read_at INTEGER,
        FOREIGN KEY (conversation_id) REFERENCES vox_conversations(id) ON DELETE CASCADE,
        FOREIGN KEY (sender_id) REFERENCES vox_users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS vox_user_blocks (
        blocker_id TEXT NOT NULL,
        blocked_id TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        PRIMARY KEY (blocker_id, blocked_id),
        FOREIGN KEY (blocker_id) REFERENCES vox_users(id) ON DELETE CASCADE,
        FOREIGN KEY (blocked_id) REFERENCES vox_users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS vox_notifications (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        actor_id TEXT NOT NULL,
        type TEXT NOT NULL,
        post_id TEXT,
        conversation_id TEXT,
        preview_text TEXT,
        is_read INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (user_id) REFERENCES vox_users(id) ON DELETE CASCADE,
        FOREIGN KEY (actor_id) REFERENCES vox_users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS vox_reports (
        id TEXT PRIMARY KEY,
        target_type TEXT NOT NULL,
        target_id TEXT NOT NULL,
        reporter_id TEXT NOT NULL,
        reason TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'open',
        resolution_note TEXT,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (reporter_id) REFERENCES vox_users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS vox_stories (
        id TEXT PRIMARY KEY,
        author_id TEXT NOT NULL,
        kind TEXT NOT NULL DEFAULT 'text',
        media_path TEXT,
        caption TEXT NOT NULL DEFAULT '',
        bg_gradient TEXT NOT NULL DEFAULT 'linear-gradient(145deg, #121628 0%, #4B3BFF 58%, #1CE2FF 100%)',
        duration_sec REAL,
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        FOREIGN KEY (author_id) REFERENCES vox_users(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_vox_stories_expires ON vox_stories(expires_at DESC);

      CREATE TABLE IF NOT EXISTS vox_story_views (
        story_id TEXT NOT NULL,
        viewer_id TEXT NOT NULL,
        viewed_at INTEGER NOT NULL,
        PRIMARY KEY (story_id, viewer_id),
        FOREIGN KEY (story_id) REFERENCES vox_stories(id) ON DELETE CASCADE,
        FOREIGN KEY (viewer_id) REFERENCES vox_users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS vox_groups (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        category TEXT NOT NULL DEFAULT 'Général',
        privacy TEXT NOT NULL DEFAULT 'public',
        creator_id TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (creator_id) REFERENCES vox_users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS vox_group_members (
        group_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        joined_at INTEGER NOT NULL,
        PRIMARY KEY (group_id, user_id),
        FOREIGN KEY (group_id) REFERENCES vox_groups(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES vox_users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS vox_group_posts (
        id TEXT PRIMARY KEY,
        group_id TEXT NOT NULL,
        author_id TEXT NOT NULL,
        body TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (group_id) REFERENCES vox_groups(id) ON DELETE CASCADE,
        FOREIGN KEY (author_id) REFERENCES vox_users(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_vox_group_posts_group ON vox_group_posts(group_id, created_at DESC);

      CREATE TABLE IF NOT EXISTS vox_pages (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'Général',
        description TEXT NOT NULL DEFAULT '',
        creator_id TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (creator_id) REFERENCES vox_users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS vox_page_followers (
        page_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        followed_at INTEGER NOT NULL,
        PRIMARY KEY (page_id, user_id),
        FOREIGN KEY (page_id) REFERENCES vox_pages(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES vox_users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS vox_page_posts (
        id TEXT PRIMARY KEY,
        page_id TEXT NOT NULL,
        author_id TEXT NOT NULL,
        body TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (page_id) REFERENCES vox_pages(id) ON DELETE CASCADE,
        FOREIGN KEY (author_id) REFERENCES vox_users(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_vox_page_posts_page ON vox_page_posts(page_id, created_at DESC);
    `);

    // Migration idempotente : autoriser email NULL pour permettre les comptes sans adresse e-mail
    const userCols = this.db.prepare('PRAGMA table_info(vox_users)').all() as Array<{ name: string; notnull: number }>;
    const emailCol = userCols.find((c) => c.name === 'email');
    if (emailCol && Number(emailCol.notnull) === 1) {
      this.db.exec('PRAGMA foreign_keys = OFF;');
      try {
        this.db.exec(`
          BEGIN TRANSACTION;
          CREATE TABLE vox_users_new (
            id TEXT PRIMARY KEY,
            handle TEXT NOT NULL UNIQUE,
            display_name TEXT NOT NULL,
            email TEXT UNIQUE,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'user',
            bio TEXT NOT NULL DEFAULT '',
            country TEXT NOT NULL DEFAULT '',
            language TEXT NOT NULL DEFAULT 'fr',
            avatar_path TEXT,
            cover_path TEXT,
            is_suspended INTEGER NOT NULL DEFAULT 0,
            created_at INTEGER NOT NULL
          );
          INSERT INTO vox_users_new (id, handle, display_name, email, password_hash, role, bio, country, language, avatar_path, cover_path, is_suspended, created_at)
          SELECT id, handle, display_name, NULLIF(TRIM(email), ''), password_hash, role, bio, country, language, avatar_path, cover_path, is_suspended, created_at
          FROM vox_users;
          DROP TABLE vox_users;
          ALTER TABLE vox_users_new RENAME TO vox_users;
          COMMIT;
        `);
      } catch (err) {
        try {
          this.db.exec('ROLLBACK;');
        } catch {
          // ignore
        }
        throw err;
      } finally {
        this.db.exec('PRAGMA foreign_keys = ON;');
      }
    }
  }

  // ===================== STOCKAGE DES MÉDIAS SOCIAUX (SÉPARÉS DES FICHIERS PERSONNELS) =====================

  saveMediaBase64(dataUrlOrBase64: string, extHint: string, subfolder: string): string {
    const cleanSub = subfolder.replace(/[^a-zA-Z0-9_-]/g, '');
    const targetDir = path.join(this.voxMediaDir, cleanSub);
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }
    const base64Part = dataUrlOrBase64.includes(',')
      ? dataUrlOrBase64.split(',').slice(1).join(',')
      : dataUrlOrBase64;
    let ext = extHint.toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin';
    if (dataUrlOrBase64.startsWith('data:image/png')) ext = 'png';
    else if (dataUrlOrBase64.startsWith('data:image/jpeg')) ext = 'jpg';
    else if (dataUrlOrBase64.startsWith('data:image/webp')) ext = 'webp';
    else if (dataUrlOrBase64.startsWith('data:audio/webm')) ext = 'webm';
    else if (dataUrlOrBase64.startsWith('data:audio/ogg')) ext = 'ogg';
    else if (dataUrlOrBase64.startsWith('data:audio/wav')) ext = 'wav';
    else if (dataUrlOrBase64.startsWith('data:audio/mpeg') || dataUrlOrBase64.startsWith('data:audio/mp3')) ext = 'mp3';

    const fileName = `${crypto.randomUUID()}.${ext}`;
    const fullPath = path.join(targetDir, fileName);
    fs.writeFileSync(fullPath, Buffer.from(base64Part, 'base64'));
    return `${cleanSub}/${fileName}`;
  }

  copyExplicitLocalFileToSocialMedia(sourceFilePath: string, subfolder: string): string {
    if (!fs.existsSync(sourceFilePath)) {
      throw new Error('Fichier source introuvable.');
    }
    const cleanSub = subfolder.replace(/[^a-zA-Z0-9_-]/g, '');
    const targetDir = path.join(this.voxMediaDir, cleanSub);
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }
    const ext = path.extname(sourceFilePath).toLowerCase() || '.bin';
    const fileName = `${crypto.randomUUID()}${ext}`;
    const fullPath = path.join(targetDir, fileName);
    fs.copyFileSync(sourceFilePath, fullPath);
    return `${cleanSub}/${fileName}`;
  }

  // ===================== AUTHENTIFICATION & COMPTES (ZÉRO COMPTE PAR DÉFAUT) =====================

  getRegisteredUsersCount(): number {
    const row = this.db.prepare('SELECT COUNT(*) AS cnt FROM vox_users').get() as { cnt: number };
    return Number(row.cnt ?? 0);
  }

  private mapUserRow(r: Record<string, unknown>, viewerId: string | null): VoxUser {
    const id = String(r.id);
    const followers = (
      this.db.prepare('SELECT COUNT(*) AS cnt FROM vox_follows WHERE following_id = ?').get(id) as {
        cnt: number;
      }
    ).cnt;
    const following = (
      this.db.prepare('SELECT COUNT(*) AS cnt FROM vox_follows WHERE follower_id = ?').get(id) as {
        cnt: number;
      }
    ).cnt;
    const postsCount = (
      this.db
        .prepare("SELECT COUNT(*) AS cnt FROM vox_posts WHERE author_id = ? AND status = 'published' AND moderation_status != 'removed'")
        .get(id) as { cnt: number }
    ).cnt;
    const isFollowing = viewerId
      ? Boolean(
          this.db
            .prepare('SELECT 1 FROM vox_follows WHERE follower_id = ? AND following_id = ?')
            .get(viewerId, id)
        )
      : false;

    return {
      id,
      handle: String(r.handle),
      displayName: String(r.display_name),
      email: r.email !== null && r.email !== undefined ? String(r.email) : '',
      role: String(r.role) as 'admin' | 'user',
      bio: String(r.bio ?? ''),
      country: String(r.country ?? ''),
      language: String(r.language ?? 'fr'),
      avatarPath: r.avatar_path !== null ? String(r.avatar_path) : null,
      coverPath: r.cover_path !== null ? String(r.cover_path) : null,
      isSuspended: Number(r.is_suspended) === 1,
      createdAt: Number(r.created_at),
      followersCount: followers,
      followingCount: following,
      postsCount,
      isFollowing,
    };
  }

  registerUser(params: {
    handle: string;
    displayName: string;
    email?: string;
    password: string;
    country?: string;
    language?: string;
    bio?: string;
  }): { user: VoxUser; token: string } {
    const cleanHandle = params.handle
      .trim()
      .toLowerCase()
      .replace(/^@/, '')
      .replace(/[^a-z0-9_.-]/g, '');
    const cleanEmail = (params.email ?? '').trim().toLowerCase();
    const displayName = params.displayName.trim();

    if (cleanHandle.length < 2) throw new Error('L’identifiant doit contenir au moins 2 caractères.');
    if (!displayName) throw new Error('Le nom d’affichage est requis.');
    if (cleanEmail && !cleanEmail.includes('@')) throw new Error('Adresse e-mail invalide.');
    if (params.password.length < 6) {
      throw new Error('Le mot de passe doit contenir au moins 6 caractères.');
    }

    const dupHandle = this.db
      .prepare('SELECT id FROM vox_users WHERE handle = ?')
      .get(cleanHandle);
    if (dupHandle) {
      throw new Error('Cet identifiant est déjà utilisé.');
    }
    if (cleanEmail) {
      const dupEmail = this.db
        .prepare('SELECT id FROM vox_users WHERE email = ?')
        .get(cleanEmail);
      if (dupEmail) {
        throw new Error('Cette adresse e-mail est déjà utilisée.');
      }
    }

    // Le tout premier compte inscrit explicitement obtient le rôle administrateur pour modérer la plateforme ;
    // aucun compte par défaut n'est pré-créé.
    const isFirstAccount = this.getRegisteredUsersCount() === 0;
    const id = crypto.randomUUID();
    const now = Date.now();
    const pwHash = hashPassword(params.password);

    this.db
      .prepare(`
        INSERT INTO vox_users (id, handle, display_name, email, password_hash, role, bio, country, language, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        id,
        cleanHandle,
        displayName,
        cleanEmail || null,
        pwHash,
        isFirstAccount ? 'admin' : 'user',
        (params.bio ?? '').trim(),
        (params.country ?? '').trim(),
        (params.language ?? 'fr').trim(),
        now
      );

    // Créer la collection par défaut « Favoris enregistrés » pour ce nouvel utilisateur
    this.db
      .prepare('INSERT INTO vox_collections (id, user_id, name, created_at) VALUES (?, ?, ?, ?)')
      .run(crypto.randomUUID(), id, 'Favoris enregistrés', now);

    const token = this.createSession(id);
    const user = this.getUserById(id, id)!;
    return { user, token };
  }

  loginUser(identifier: string, password: string): { user: VoxUser; token: string } {
    const clean = identifier.trim().toLowerCase().replace(/^@/, '');
    if (!clean) {
      throw new Error('Identifiant ou mot de passe incorrect.');
    }
    const row = this.db
      .prepare('SELECT * FROM vox_users WHERE handle = ? OR (email IS NOT NULL AND email = ?)')
      .get(clean, clean) as Record<string, unknown> | undefined;

    if (!row || !verifyPassword(password, String(row.password_hash))) {
      throw new Error('Identifiant ou mot de passe incorrect.');
    }
    if (Number(row.is_suspended) === 1) {
      throw new Error('Ce compte a été suspendu par la modération VOX.');
    }
    const id = String(row.id);
    const token = this.createSession(id);
    return { user: this.mapUserRow(row, id), token };
  }

  private createSession(userId: string): string {
    const token = crypto.randomBytes(32).toString('hex');
    const now = Date.now();
    const expires = now + 30 * 24 * 60 * 60 * 1000;
    this.db
      .prepare('INSERT INTO vox_sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
      .run(token, userId, now, expires);
    return token;
  }

  getUserFromToken(token: string | null | undefined): VoxUser | null {
    if (!token) return null;
    const row = this.db
      .prepare(`
        SELECT u.* FROM vox_sessions s
        INNER JOIN vox_users u ON u.id = s.user_id
        WHERE s.token = ? AND s.expires_at > ? AND u.is_suspended = 0
      `)
      .get(token, Date.now()) as Record<string, unknown> | undefined;
    return row ? this.mapUserRow(row, String(row.id)) : null;
  }

  logoutSession(token: string): void {
    this.db.prepare('DELETE FROM vox_sessions WHERE token = ?').run(token);
  }

  getUserById(userId: string, viewerId: string | null): VoxUser | null {
    const row = this.db.prepare('SELECT * FROM vox_users WHERE id = ?').get(userId) as
      | Record<string, unknown>
      | undefined;
    return row ? this.mapUserRow(row, viewerId) : null;
  }

  getUserByHandle(handle: string, viewerId: string | null): VoxUser | null {
    const clean = handle.trim().replace(/^@/, '').toLowerCase();
    const row = this.db.prepare('SELECT * FROM vox_users WHERE LOWER(handle) = ?').get(clean) as
      | Record<string, unknown>
      | undefined;
    return row ? this.mapUserRow(row, viewerId) : null;
  }

  listFollowers(userId: string, viewerId: string | null): VoxUser[] {
    const rows = this.db
      .prepare(
        `SELECT u.* FROM vox_follows f
         INNER JOIN vox_users u ON u.id = f.follower_id
         WHERE f.following_id = ? AND u.is_suspended = 0
         ORDER BY f.created_at DESC`
      )
      .all(userId) as Record<string, unknown>[];
    return rows.map((r) => this.mapUserRow(r, viewerId));
  }

  listFollowing(userId: string, viewerId: string | null): VoxUser[] {
    const rows = this.db
      .prepare(
        `SELECT u.* FROM vox_follows f
         INNER JOIN vox_users u ON u.id = f.following_id
         WHERE f.follower_id = ? AND u.is_suspended = 0
         ORDER BY f.created_at DESC`
      )
      .all(userId) as Record<string, unknown>[];
    return rows.map((r) => this.mapUserRow(r, viewerId));
  }

  listBlockedUsers(userId: string): VoxUser[] {
    const rows = this.db
      .prepare(
        `SELECT u.* FROM vox_user_blocks b
         INNER JOIN vox_users u ON u.id = b.blocked_id
         WHERE b.blocker_id = ?
         ORDER BY b.created_at DESC`
      )
      .all(userId) as Record<string, unknown>[];
    return rows.map((r) => this.mapUserRow(r, userId));
  }

  updateUserProfile(
    userId: string,
    patch: {
      displayName?: string;
      bio?: string;
      country?: string;
      language?: string;
      avatarBase64?: string | null;
      coverBase64?: string | null;
    }
  ): VoxUser {
    const current = this.db.prepare('SELECT * FROM vox_users WHERE id = ?').get(userId) as
      | Record<string, unknown>
      | undefined;
    if (!current) throw new Error('Utilisateur introuvable.');

    let avatarPath = current.avatar_path as string | null;
    let coverPath = current.cover_path as string | null;
    if (patch.avatarBase64) {
      avatarPath = this.saveMediaBase64(patch.avatarBase64, 'png', 'avatars');
    }
    if (patch.coverBase64) {
      coverPath = this.saveMediaBase64(patch.coverBase64, 'jpg', 'covers');
    }

    this.db
      .prepare(`
        UPDATE vox_users
        SET display_name = ?, bio = ?, country = ?, language = ?, avatar_path = ?, cover_path = ?
        WHERE id = ?
      `)
      .run(
        patch.displayName?.trim() || String(current.display_name),
        patch.bio !== undefined ? patch.bio.trim() : String(current.bio ?? ''),
        patch.country !== undefined ? patch.country.trim() : String(current.country ?? ''),
        patch.language !== undefined ? patch.language.trim() : String(current.language ?? 'fr'),
        avatarPath,
        coverPath,
        userId
      );

    return this.getUserById(userId, userId)!;
  }

  listUsers(viewerId: string | null, query = ''): VoxUser[] {
    const q = query.trim().toLowerCase();
    const rows = (q
      ? this.db
          .prepare(
            "SELECT * FROM vox_users WHERE is_suspended = 0 AND (LOWER(display_name) LIKE ? OR LOWER(handle) LIKE ? OR LOWER(bio) LIKE ?) ORDER BY created_at DESC LIMIT 60"
          )
          .all(`%${q}%`, `%${q}%`, `%${q}%`)
      : this.db
          .prepare('SELECT * FROM vox_users WHERE is_suspended = 0 ORDER BY created_at DESC LIMIT 60')
          .all()) as Record<string, unknown>[];
    return rows.map((r) => this.mapUserRow(r, viewerId));
  }

  toggleFollow(followerId: string, targetUserId: string): boolean {
    if (followerId === targetUserId) throw new Error('Impossible de vous abonner à vous-même.');
    const exists = this.db
      .prepare('SELECT 1 FROM vox_follows WHERE follower_id = ? AND following_id = ?')
      .get(followerId, targetUserId);
    if (exists) {
      this.db
        .prepare('DELETE FROM vox_follows WHERE follower_id = ? AND following_id = ?')
        .run(followerId, targetUserId);
      return false;
    }
    this.db
      .prepare('INSERT INTO vox_follows (follower_id, following_id, created_at) VALUES (?, ?, ?)')
      .run(followerId, targetUserId, Date.now());
    this.createNotification({
      userId: targetUserId,
      actorId: followerId,
      type: 'follow',
      previewText: 's’est abonné(e) à votre profil VOX',
    });
    return true;
  }

  // ===================== PUBLICATIONS MULTIMÉDIAS =====================

  private mapPostRow(r: Record<string, unknown>, viewerId: string | null, depth = 0): VoxPost {
    const id = String(r.id);
    const authorId = String(r.author_id);
    const likesCount = (
      this.db.prepare('SELECT COUNT(*) AS cnt FROM vox_post_likes WHERE post_id = ?').get(id) as {
        cnt: number;
      }
    ).cnt;
    const commentsCount = (
      this.db
        .prepare('SELECT COUNT(*) AS cnt FROM vox_comments WHERE post_id = ? AND is_removed = 0')
        .get(id) as { cnt: number }
    ).cnt;
    const likedByMe = viewerId
      ? Boolean(
          this.db
            .prepare('SELECT 1 FROM vox_post_likes WHERE post_id = ? AND user_id = ?')
            .get(id, viewerId)
        )
      : false;
    const savedByMe = viewerId
      ? Boolean(
          this.db
            .prepare(
              `SELECT 1 FROM vox_collection_items ci
               INNER JOIN vox_collections c ON c.id = ci.collection_id
               WHERE c.user_id = ? AND ci.post_id = ?`
            )
            .get(viewerId, id)
        )
      : false;

    let media: VoxPostMedia = {};
    try {
      media = JSON.parse(String(r.media_json || '{}')) as VoxPostMedia;
    } catch {
      media = {};
    }

    const repostOfId = r.repost_of_id !== null ? String(r.repost_of_id) : null;
    let repostOf: VoxPost | null = null;
    if (repostOfId && depth === 0) {
      const orig = this.db.prepare('SELECT * FROM vox_posts WHERE id = ?').get(repostOfId) as
        | Record<string, unknown>
        | undefined;
      if (orig) repostOf = this.mapPostRow(orig, viewerId, 1);
    }

    return {
      id,
      authorId,
      kind: String(r.kind) as VoxPostKind,
      status: String(r.status) as VoxPostStatus,
      visibility: String(r.visibility) as VoxVisibility,
      title: r.title !== null ? String(r.title) : null,
      body: String(r.body ?? ''),
      category: String(r.category ?? 'Général'),
      hashtags: JSON.parse(String(r.hashtags_json || '[]')),
      mentions: JSON.parse(String(r.mentions_json || '[]')),
      allowComments: Number(r.allow_comments) === 1,
      repostOfId,
      language: String(r.language ?? 'fr'),
      country: String(r.country ?? ''),
      media,
      moderationStatus: String(r.moderation_status) as VoxPost['moderationStatus'],
      createdAt: Number(r.created_at),
      updatedAt: Number(r.updated_at),
      author: this.getUserById(authorId, viewerId) ?? undefined,
      repostOf,
      likesCount,
      commentsCount,
      sharesCount: Number(r.shares_count ?? 0),
      likedByMe,
      savedByMe,
    };
  }

  createPost(
    authorId: string,
    input: {
      id?: string;
      kind: VoxPostKind;
      status: VoxPostStatus;
      visibility: VoxVisibility;
      title?: string | null;
      body: string;
      category?: string;
      hashtags?: string[];
      mentions?: string[];
      allowComments?: boolean;
      repostOfId?: string | null;
      language?: string;
      country?: string;
      media: VoxPostMedia;
    }
  ): VoxPost {
    const user = this.getUserById(authorId, authorId);
    if (!user || user.isSuspended) throw new Error('Compte non autorisé à publier.');

    const extracted = extractTagsAndMentions(`${input.title ?? ''} ${input.body}`);
    const hashtags = Array.from(
      new Set([...(input.hashtags ?? []).map((h) => h.replace(/^#/, '').toLowerCase()), ...extracted.hashtags])
    ).filter(Boolean);
    const mentions = Array.from(
      new Set([...(input.mentions ?? []).map((m) => m.replace(/^@/, '').toLowerCase()), ...extracted.mentions])
    ).filter(Boolean);

    const now = Date.now();
    const id = input.id || crypto.randomUUID();
    if (input.id) {
      const existing = this.db.prepare('SELECT author_id FROM vox_posts WHERE id = ?').get(input.id) as
        | { author_id: string }
        | undefined;
      if (existing && existing.author_id !== authorId && user.role !== 'admin') {
        throw new Error('Modification non autorisée sur cette publication.');
      }
    }

    this.db
      .prepare(`
        INSERT INTO vox_posts (
          id, author_id, kind, status, visibility, title, body, category,
          hashtags_json, mentions_json, allow_comments, repost_of_id,
          language, country, media_json, moderation_status, shares_count, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', 0, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          kind = excluded.kind,
          status = excluded.status,
          visibility = excluded.visibility,
          title = excluded.title,
          body = excluded.body,
          category = excluded.category,
          hashtags_json = excluded.hashtags_json,
          mentions_json = excluded.mentions_json,
          allow_comments = excluded.allow_comments,
          language = excluded.language,
          media_json = excluded.media_json,
          updated_at = excluded.updated_at
      `)
      .run(
        id,
        authorId,
        input.kind,
        input.status,
        input.visibility,
        input.title?.trim() || null,
        input.body,
        input.category?.trim() || 'Général',
        JSON.stringify(hashtags),
        JSON.stringify(mentions),
        input.allowComments === false ? 0 : 1,
        input.repostOfId ?? null,
        input.language || user.language || 'fr',
        input.country || user.country || '',
        JSON.stringify(input.media ?? {}),
        now,
        now
      );

    if (input.status === 'published') {
      // Incrémenter le compteur de partage si c'est un repost
      if (input.repostOfId) {
        this.db.prepare('UPDATE vox_posts SET shares_count = shares_count + 1 WHERE id = ?').run(input.repostOfId);
        const orig = this.db.prepare('SELECT author_id FROM vox_posts WHERE id = ?').get(input.repostOfId) as
          | { author_id: string }
          | undefined;
        if (orig && orig.author_id !== authorId) {
          this.createNotification({
            userId: orig.author_id,
            actorId: authorId,
            type: 'share',
            postId: input.repostOfId,
            previewText: 'a partagé votre publication sur VOX',
          });
        }
      }

      // Notifier les utilisateurs mentionnés
      for (const handle of mentions) {
        const target = this.db.prepare('SELECT id FROM vox_users WHERE handle = ?').get(handle) as
          | { id: string }
          | undefined;
        if (target && target.id !== authorId) {
          this.createNotification({
            userId: target.id,
            actorId: authorId,
            type: 'mention',
            postId: id,
            previewText: input.body.slice(0, 90),
          });
        }
      }

      // Notifier les abonnés si publication publique/abonnés
      if (input.visibility !== 'private') {
        const followers = this.db
          .prepare('SELECT follower_id FROM vox_follows WHERE following_id = ?')
          .all(authorId) as { follower_id: string }[];
        for (const f of followers) {
          this.createNotification({
            userId: f.follower_id,
            actorId: authorId,
            type: 'new_post',
            postId: id,
            previewText: input.title || input.body.slice(0, 90) || 'Nouvelle publication',
          });
        }
      }
    }

    return this.getPostById(id, authorId)!;
  }

  getPostById(postId: string, viewerId: string | null): VoxPost | null {
    const row = this.db.prepare('SELECT * FROM vox_posts WHERE id = ?').get(postId) as
      | Record<string, unknown>
      | undefined;
    if (!row) return null;
    const post = this.mapPostRow(row, viewerId);
    if (post.moderationStatus === 'removed') return null;
    if (post.status === 'draft' && post.authorId !== viewerId) return null;
    if (post.visibility === 'private' && post.authorId !== viewerId) return null;
    if (post.visibility === 'followers' && post.authorId !== viewerId) {
      if (!viewerId) return null;
      const follows = this.db
        .prepare('SELECT 1 FROM vox_follows WHERE follower_id = ? AND following_id = ?')
        .get(viewerId, post.authorId);
      if (!follows) return null;
    }
    return post;
  }

  getPersonalStats(userId: string): VoxPersonalStats {
    const published = this.listFeedPosts({
      viewerId: userId,
      tab: 'world',
      authorId: userId,
      status: 'published',
    });
    const drafts = this.listFeedPosts({
      viewerId: userId,
      tab: 'world',
      authorId: userId,
      status: 'draft',
    });
    const profile = this.getUserById(userId, userId);
    const kindMap = new Map<VoxPostKind, number>();
    let totalLikesReceived = 0;
    let totalCommentsReceived = 0;
    let totalSharesReceived = 0;

    for (const p of published) {
      kindMap.set(p.kind, (kindMap.get(p.kind) ?? 0) + 1);
      totalLikesReceived += p.likesCount;
      totalCommentsReceived += p.commentsCount;
      totalSharesReceived += p.sharesCount;
    }

    const topPosts = [...published]
      .sort(
        (a, b) =>
          b.likesCount + b.commentsCount * 2 + b.sharesCount * 2 -
          (a.likesCount + a.commentsCount * 2 + a.sharesCount * 2)
      )
      .slice(0, 5)
      .map((p) => ({
        id: p.id,
        title: p.title || p.body.slice(0, 60) || 'Publication VOX',
        likesCount: p.likesCount,
        commentsCount: p.commentsCount,
        sharesCount: p.sharesCount,
      }));

    return {
      postsCount: published.length,
      draftsCount: drafts.length,
      totalLikesReceived,
      totalCommentsReceived,
      totalSharesReceived,
      followersCount: profile?.followersCount ?? 0,
      followingCount: profile?.followingCount ?? 0,
      kindBreakdown: Array.from(kindMap.entries()).map(([kind, count]) => ({ kind, count })),
      topPosts,
    };
  }

  deletePost(postId: string, requesterId: string, isAdmin = false): void {
    const row = this.db.prepare('SELECT author_id FROM vox_posts WHERE id = ?').get(postId) as
      | { author_id: string }
      | undefined;
    if (!row) return;
    if (row.author_id !== requesterId && !isAdmin) {
      throw new Error('Action non autorisée.');
    }
    this.db.prepare('DELETE FROM vox_posts WHERE id = ?').run(postId);
  }

  listFeedPosts(params: {
    viewerId: string | null;
    tab: 'for_you' | 'following' | 'trending' | 'world';
    kind?: VoxPostKind | 'all';
    category?: string;
    language?: string;
    authorId?: string;
    query?: string;
    status?: 'published' | 'draft';
  }): VoxPost[] {
    const status = params.status ?? 'published';
    const rows = this.db
      .prepare(
        `SELECT p.* FROM vox_posts p
         INNER JOIN vox_users u ON u.id = p.author_id
         WHERE p.status = ? AND p.moderation_status != 'removed' AND u.is_suspended = 0
         ORDER BY p.created_at DESC
         LIMIT 200`
      )
      .all(status) as Record<string, unknown>[];

    let posts = rows.map((r) => this.mapPostRow(r, params.viewerId));

    // Filtrage visibilité & blocages
    const blockedSet = new Set<string>();
    const followingSet = new Set<string>();
    if (params.viewerId) {
      const blocks = this.db
        .prepare('SELECT blocked_id FROM vox_user_blocks WHERE blocker_id = ?')
        .all(params.viewerId) as { blocked_id: string }[];
      for (const b of blocks) blockedSet.add(b.blocked_id);

      const follows = this.db
        .prepare('SELECT following_id FROM vox_follows WHERE follower_id = ?')
        .all(params.viewerId) as { following_id: string }[];
      for (const f of follows) followingSet.add(f.following_id);
    }

    posts = posts.filter((p) => {
      if (blockedSet.has(p.authorId)) return false;
      if (status === 'draft') return p.authorId === params.viewerId;
      if (p.visibility === 'private') return p.authorId === params.viewerId;
      if (p.visibility === 'followers') {
        return p.authorId === params.viewerId || followingSet.has(p.authorId);
      }
      return true;
    });

    if (params.tab === 'following' && params.viewerId) {
      posts = posts.filter((p) => followingSet.has(p.authorId) || p.authorId === params.viewerId);
    }

    if (params.authorId) {
      posts = posts.filter((p) => p.authorId === params.authorId);
    }
    if (params.kind && params.kind !== 'all') {
      posts = posts.filter((p) => p.kind === params.kind);
    }
    if (params.category && params.category !== 'all') {
      posts = posts.filter((p) => p.category === params.category);
    }
    if (params.language && params.language !== 'all') {
      posts = posts.filter((p) => p.language.toLowerCase() === params.language!.toLowerCase());
    }
    if (params.query && params.query.trim()) {
      const q = params.query.trim().toLowerCase();
      posts = posts.filter((p) => {
        const hay = [
          p.title ?? '',
          p.body,
          p.category,
          p.hashtags.join(' '),
          p.author?.displayName ?? '',
          p.author?.handle ?? '',
          p.media.audio?.title ?? '',
          p.media.poster?.headline ?? '',
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      });
    }

    if (params.tab === 'trending') {
      posts.sort((a, b) => {
        const scoreA = a.likesCount * 2 + a.commentsCount * 3 + a.sharesCount * 4;
        const scoreB = b.likesCount * 2 + b.commentsCount * 3 + b.sharesCount * 4;
        return scoreB - scoreA || b.createdAt - a.createdAt;
      });
    }

    return posts;
  }

  // ===================== LIKES, COMMENTAIRES, FAVORIS, COLLECTIONS =====================

  togglePostLike(postId: string, userId: string): boolean {
    const exists = this.db
      .prepare('SELECT 1 FROM vox_post_likes WHERE post_id = ? AND user_id = ?')
      .get(postId, userId);
    if (exists) {
      this.db.prepare('DELETE FROM vox_post_likes WHERE post_id = ? AND user_id = ?').run(postId, userId);
      return false;
    }
    this.db
      .prepare('INSERT INTO vox_post_likes (post_id, user_id, created_at) VALUES (?, ?, ?)')
      .run(postId, userId, Date.now());
    const post = this.db.prepare('SELECT author_id, title, body FROM vox_posts WHERE id = ?').get(postId) as
      | { author_id: string; title: string | null; body: string }
      | undefined;
    if (post && post.author_id !== userId) {
      this.createNotification({
        userId: post.author_id,
        actorId: userId,
        type: 'like',
        postId,
        previewText: post.title || post.body.slice(0, 80) || 'votre publication',
      });
    }
    return true;
  }

  listComments(postId: string, viewerId: string | null): VoxComment[] {
    const rows = this.db
      .prepare('SELECT * FROM vox_comments WHERE post_id = ? AND is_removed = 0 ORDER BY created_at ASC')
      .all(postId) as Record<string, unknown>[];

    const map = new Map<string, VoxComment>();
    const roots: VoxComment[] = [];

    for (const r of rows) {
      const id = String(r.id);
      const likesCount = (
        this.db.prepare('SELECT COUNT(*) AS cnt FROM vox_comment_likes WHERE comment_id = ?').get(id) as {
          cnt: number;
        }
      ).cnt;
      const likedByMe = viewerId
        ? Boolean(
            this.db
              .prepare('SELECT 1 FROM vox_comment_likes WHERE comment_id = ? AND user_id = ?')
              .get(id, viewerId)
          )
        : false;
      const c: VoxComment = {
        id,
        postId: String(r.post_id),
        authorId: String(r.author_id),
        parentId: r.parent_id !== null ? String(r.parent_id) : null,
        body: String(r.body),
        createdAt: Number(r.created_at),
        author: this.getUserById(String(r.author_id), viewerId) ?? undefined,
        likesCount,
        likedByMe,
        replies: [],
      };
      map.set(id, c);
    }

    for (const c of map.values()) {
      if (c.parentId && map.has(c.parentId)) {
        map.get(c.parentId)!.replies!.push(c);
      } else {
        roots.push(c);
      }
    }
    return roots;
  }

  addComment(postId: string, authorId: string, body: string, parentId: string | null = null): VoxComment {
    const clean = body.trim();
    if (!clean) throw new Error('Le commentaire ne peut pas être vide.');
    const post = this.db
      .prepare('SELECT author_id, allow_comments FROM vox_posts WHERE id = ?')
      .get(postId) as { author_id: string; allow_comments: number } | undefined;
    if (!post) throw new Error('Publication introuvable.');
    if (post.allow_comments !== 1) throw new Error('Les commentaires sont désactivés pour cette publication.');

    const id = crypto.randomUUID();
    const now = Date.now();
    this.db
      .prepare('INSERT INTO vox_comments (id, post_id, author_id, parent_id, body, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(id, postId, authorId, parentId, clean, now);

    if (parentId) {
      const parent = this.db.prepare('SELECT author_id FROM vox_comments WHERE id = ?').get(parentId) as
        | { author_id: string }
        | undefined;
      if (parent && parent.author_id !== authorId) {
        this.createNotification({
          userId: parent.author_id,
          actorId: authorId,
          type: 'reply',
          postId,
          previewText: clean.slice(0, 90),
        });
      }
    } else if (post.author_id !== authorId) {
      this.createNotification({
        userId: post.author_id,
        actorId: authorId,
        type: 'comment',
        postId,
        previewText: clean.slice(0, 90),
      });
    }

    return this.listComments(postId, authorId).find((c) => c.id === id) ?? {
      id,
      postId,
      authorId,
      parentId,
      body: clean,
      createdAt: now,
      author: this.getUserById(authorId, authorId) ?? undefined,
      likesCount: 0,
      likedByMe: false,
      replies: [],
    };
  }

  deleteComment(commentId: string, requesterId: string, isAdmin = false): void {
    const row = this.db.prepare('SELECT author_id FROM vox_comments WHERE id = ?').get(commentId) as
      | { author_id: string }
      | undefined;
    if (!row) return;
    if (row.author_id !== requesterId && !isAdmin) throw new Error('Action non autorisée.');
    this.db.prepare('UPDATE vox_comments SET is_removed = 1 WHERE id = ?').run(commentId);
  }

  toggleCommentLike(commentId: string, userId: string): boolean {
    const exists = this.db
      .prepare('SELECT 1 FROM vox_comment_likes WHERE comment_id = ? AND user_id = ?')
      .get(commentId, userId);
    if (exists) {
      this.db.prepare('DELETE FROM vox_comment_likes WHERE comment_id = ? AND user_id = ?').run(commentId, userId);
      return false;
    }
    this.db
      .prepare('INSERT INTO vox_comment_likes (comment_id, user_id, created_at) VALUES (?, ?, ?)')
      .run(commentId, userId, Date.now());
    return true;
  }

  listCollections(userId: string): VoxCollection[] {
    const rows = this.db
      .prepare(
        `SELECT c.*, COUNT(ci.post_id) AS items_count
         FROM vox_collections c
         LEFT JOIN vox_collection_items ci ON ci.collection_id = c.id
         WHERE c.user_id = ?
         GROUP BY c.id
         ORDER BY c.created_at ASC`
      )
      .all(userId) as Record<string, unknown>[];
    return rows.map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      name: String(r.name),
      createdAt: Number(r.created_at),
      itemsCount: Number(r.items_count ?? 0),
    }));
  }

  createCollection(userId: string, name: string): VoxCollection {
    const clean = name.trim();
    if (!clean) throw new Error('Nom de collection requis.');
    const id = crypto.randomUUID();
    const now = Date.now();
    this.db
      .prepare('INSERT INTO vox_collections (id, user_id, name, created_at) VALUES (?, ?, ?, ?)')
      .run(id, userId, clean, now);
    return { id, userId, name: clean, createdAt: now, itemsCount: 0 };
  }

  toggleSavePost(userId: string, postId: string, collectionId?: string): boolean {
    const collections = this.listCollections(userId);
    let targetColId = collectionId || collections[0]?.id;
    if (!targetColId) {
      targetColId = this.createCollection(userId, 'Favoris enregistrés').id;
    }
    const existing = this.db
      .prepare('SELECT 1 FROM vox_collection_items WHERE collection_id = ? AND post_id = ?')
      .get(targetColId, postId);
    if (existing) {
      this.db
        .prepare('DELETE FROM vox_collection_items WHERE collection_id = ? AND post_id = ?')
        .run(targetColId, postId);
      return false;
    }
    this.db
      .prepare('INSERT INTO vox_collection_items (collection_id, post_id, added_at) VALUES (?, ?, ?)')
      .run(targetColId, postId, Date.now());
    return true;
  }

  getCollectionPosts(userId: string, collectionId?: string): VoxPost[] {
    const rows = (collectionId
      ? this.db
          .prepare(
            `SELECT p.* FROM vox_collection_items ci
             INNER JOIN vox_collections c ON c.id = ci.collection_id
             INNER JOIN vox_posts p ON p.id = ci.post_id
             WHERE c.user_id = ? AND c.id = ? AND p.moderation_status != 'removed'
             ORDER BY ci.added_at DESC`
          )
          .all(userId, collectionId)
      : this.db
          .prepare(
            `SELECT DISTINCT p.* FROM vox_collection_items ci
             INNER JOIN vox_collections c ON c.id = ci.collection_id
             INNER JOIN vox_posts p ON p.id = ci.post_id
             WHERE c.user_id = ? AND p.moderation_status != 'removed'
             ORDER BY ci.added_at DESC`
          )
          .all(userId)) as Record<string, unknown>[];
    return rows.map((r) => this.mapPostRow(r, userId));
  }

  // ===================== MESSAGERIE PRIVÉE =====================

  getOrCreateDirectConversation(userId: string, otherUserId: string): VoxConversation {
    if (userId === otherUserId) throw new Error('Conversation invalide.');
    const existing = this.db
      .prepare(
        `SELECT c.id FROM vox_conversations c
         INNER JOIN vox_conversation_members m1 ON m1.conversation_id = c.id AND m1.user_id = ?
         INNER JOIN vox_conversation_members m2 ON m2.conversation_id = c.id AND m2.user_id = ?
         WHERE c.kind = 'direct'
         LIMIT 1`
      )
      .get(userId, otherUserId) as { id: string } | undefined;

    if (existing) {
      return this.listConversations(userId, true).find((c) => c.id === existing.id)!;
    }

    const convId = crypto.randomUUID();
    const now = Date.now();
    this.db
      .prepare("INSERT INTO vox_conversations (id, kind, title, updated_at) VALUES (?, 'direct', NULL, ?)")
      .run(convId, now);
    this.db
      .prepare('INSERT INTO vox_conversation_members (conversation_id, user_id, archived) VALUES (?, ?, 0)')
      .run(convId, userId);
    this.db
      .prepare('INSERT INTO vox_conversation_members (conversation_id, user_id, archived) VALUES (?, ?, 0)')
      .run(convId, otherUserId);

    return this.listConversations(userId, true).find((c) => c.id === convId)!;
  }

  listConversations(userId: string, includeArchived = false): VoxConversation[] {
    const rows = this.db
      .prepare(
        `SELECT c.*, cm.archived FROM vox_conversations c
         INNER JOIN vox_conversation_members cm ON cm.conversation_id = c.id
         WHERE cm.user_id = ? ${includeArchived ? '' : 'AND cm.archived = 0'}
         ORDER BY c.updated_at DESC`
      )
      .all(userId) as Record<string, unknown>[];

    return rows.map((r) => {
      const convId = String(r.id);
      const otherMember = this.db
        .prepare('SELECT user_id FROM vox_conversation_members WHERE conversation_id = ? AND user_id != ? LIMIT 1')
        .get(convId, userId) as { user_id: string } | undefined;
      const otherUser = otherMember ? this.getUserById(otherMember.user_id, userId) : null;
      const lastMsgRow = this.db
        .prepare('SELECT * FROM vox_messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 1')
        .get(convId) as Record<string, unknown> | undefined;
      const unreadCount = (
        this.db
          .prepare(
            'SELECT COUNT(*) AS cnt FROM vox_messages WHERE conversation_id = ? AND sender_id != ? AND read_at IS NULL'
          )
          .get(convId, userId) as { cnt: number }
      ).cnt;
      const isBlocked = otherUser
        ? Boolean(
            this.db
              .prepare('SELECT 1 FROM vox_user_blocks WHERE blocker_id = ? AND blocked_id = ?')
              .get(userId, otherUser.id)
          )
        : false;

      return {
        id: convId,
        kind: String(r.kind) as 'direct' | 'group',
        title: r.title !== null ? String(r.title) : null,
        archived: Number(r.archived) === 1,
        updatedAt: Number(r.updated_at),
        otherUser,
        lastMessage: lastMsgRow ? this.mapMessageRow(lastMsgRow, userId) : null,
        unreadCount,
        isBlocked,
      };
    });
  }

  private mapMessageRow(r: Record<string, unknown>, viewerId: string | null): VoxMessage {
    const sharedPostId = r.shared_post_id !== null ? String(r.shared_post_id) : null;
    return {
      id: String(r.id),
      conversationId: String(r.conversation_id),
      senderId: String(r.sender_id),
      body: String(r.body ?? ''),
      attachmentType: String(r.attachment_type ?? 'none') as VoxMessage['attachmentType'],
      attachmentPath: r.attachment_path !== null ? String(r.attachment_path) : null,
      sharedPostId,
      sharedPost: sharedPostId ? this.getPostById(sharedPostId, viewerId) : null,
      createdAt: Number(r.created_at),
      readAt: r.read_at !== null ? Number(r.read_at) : null,
      sender: this.getUserById(String(r.sender_id), viewerId) ?? undefined,
    };
  }

  listMessages(conversationId: string, userId: string): VoxMessage[] {
    const member = this.db
      .prepare('SELECT 1 FROM vox_conversation_members WHERE conversation_id = ? AND user_id = ?')
      .get(conversationId, userId);
    if (!member) throw new Error('Accès refusé à cette conversation.');

    this.db
      .prepare('UPDATE vox_messages SET read_at = ? WHERE conversation_id = ? AND sender_id != ? AND read_at IS NULL')
      .run(Date.now(), conversationId, userId);

    const rows = this.db
      .prepare('SELECT * FROM vox_messages WHERE conversation_id = ? ORDER BY created_at ASC')
      .all(conversationId) as Record<string, unknown>[];
    return rows.map((r) => this.mapMessageRow(r, userId));
  }

  sendMessage(
    conversationId: string,
    senderId: string,
    input: {
      body: string;
      attachmentType?: VoxMessage['attachmentType'];
      attachmentPath?: string | null;
      sharedPostId?: string | null;
    }
  ): VoxMessage {
    const members = this.db
      .prepare('SELECT user_id FROM vox_conversation_members WHERE conversation_id = ?')
      .all(conversationId) as { user_id: string }[];
    if (!members.some((m) => m.user_id === senderId)) {
      throw new Error('Vous n’êtes pas membre de cette conversation.');
    }

    for (const m of members) {
      if (m.user_id === senderId) continue;
      const blocked = this.db
        .prepare('SELECT 1 FROM vox_user_blocks WHERE blocker_id = ? AND blocked_id = ?')
        .get(m.user_id, senderId);
      if (blocked) throw new Error('Cet utilisateur n’accepte pas vos messages.');
    }

    const id = crypto.randomUUID();
    const now = Date.now();
    this.db
      .prepare(
        `INSERT INTO vox_messages (id, conversation_id, sender_id, body, attachment_type, attachment_path, shared_post_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        conversationId,
        senderId,
        input.body.trim(),
        input.attachmentType ?? 'none',
        input.attachmentPath ?? null,
        input.sharedPostId ?? null,
        now
      );
    this.db.prepare('UPDATE vox_conversations SET updated_at = ? WHERE id = ?').run(now, conversationId);

    if (input.sharedPostId) {
      this.db.prepare('UPDATE vox_posts SET shares_count = shares_count + 1 WHERE id = ?').run(input.sharedPostId);
    }

    for (const m of members) {
      if (m.user_id !== senderId) {
        this.createNotification({
          userId: m.user_id,
          actorId: senderId,
          type: 'message',
          conversationId,
          previewText: input.body.trim().slice(0, 80) || 'Pièce jointe partagée',
        });
      }
    }

    const row = this.db.prepare('SELECT * FROM vox_messages WHERE id = ?').get(id) as Record<string, unknown>;
    return this.mapMessageRow(row, senderId);
  }

  toggleArchiveConversation(conversationId: string, userId: string): boolean {
    const row = this.db
      .prepare('SELECT archived FROM vox_conversation_members WHERE conversation_id = ? AND user_id = ?')
      .get(conversationId, userId) as { archived: number } | undefined;
    if (!row) return false;
    const next = row.archived === 1 ? 0 : 1;
    this.db
      .prepare('UPDATE vox_conversation_members SET archived = ? WHERE conversation_id = ? AND user_id = ?')
      .run(next, conversationId, userId);
    return next === 1;
  }

  toggleBlockUser(blockerId: string, targetUserId: string): boolean {
    const exists = this.db
      .prepare('SELECT 1 FROM vox_user_blocks WHERE blocker_id = ? AND blocked_id = ?')
      .get(blockerId, targetUserId);
    if (exists) {
      this.db
        .prepare('DELETE FROM vox_user_blocks WHERE blocker_id = ? AND blocked_id = ?')
        .run(blockerId, targetUserId);
      return false;
    }
    this.db
      .prepare('INSERT INTO vox_user_blocks (blocker_id, blocked_id, created_at) VALUES (?, ?, ?)')
      .run(blockerId, targetUserId, Date.now());
    return true;
  }

  // ===================== NOTIFICATIONS =====================

  createNotification(input: {
    userId: string;
    actorId: string;
    type: VoxNotificationType;
    postId?: string | null;
    conversationId?: string | null;
    previewText?: string | null;
  }): void {
    if (input.userId === input.actorId) return;
    this.db
      .prepare(
        `INSERT INTO vox_notifications (id, user_id, actor_id, type, post_id, conversation_id, preview_text, is_read, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`
      )
      .run(
        crypto.randomUUID(),
        input.userId,
        input.actorId,
        input.type,
        input.postId ?? null,
        input.conversationId ?? null,
        input.previewText ?? null,
        Date.now()
      );
  }

  listNotifications(userId: string): VoxNotification[] {
    const rows = this.db
      .prepare('SELECT * FROM vox_notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 100')
      .all(userId) as Record<string, unknown>[];
    return rows.map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      actorId: String(r.actor_id),
      type: String(r.type) as VoxNotificationType,
      postId: r.post_id !== null ? String(r.post_id) : null,
      conversationId: r.conversation_id !== null ? String(r.conversation_id) : null,
      previewText: r.preview_text !== null ? String(r.preview_text) : null,
      isRead: Number(r.is_read) === 1,
      createdAt: Number(r.created_at),
      actor: this.getUserById(String(r.actor_id), userId) ?? undefined,
    }));
  }

  markNotificationRead(userId: string, notifId?: string): void {
    if (notifId) {
      this.db
        .prepare('UPDATE vox_notifications SET is_read = 1 WHERE id = ? AND user_id = ?')
        .run(notifId, userId);
    } else {
      this.db.prepare('UPDATE vox_notifications SET is_read = 1 WHERE user_id = ?').run(userId);
    }
  }

  // ===================== SIGNALEMENTS & ADMINISTRATION =====================

  createReport(
    reporterId: string,
    targetType: 'post' | 'comment' | 'user',
    targetId: string,
    reason: string
  ): VoxReport {
    const id = crypto.randomUUID();
    const now = Date.now();
    this.db
      .prepare(
        "INSERT INTO vox_reports (id, target_type, target_id, reporter_id, reason, status, created_at) VALUES (?, ?, ?, ?, ?, 'open', ?)"
      )
      .run(id, targetType, targetId, reporterId, reason.trim(), now);
    if (targetType === 'post') {
      this.db.prepare("UPDATE vox_posts SET moderation_status = 'flagged' WHERE id = ? AND moderation_status = 'approved'").run(targetId);
    }
    return {
      id,
      targetType,
      targetId,
      reporterId,
      reason: reason.trim(),
      status: 'open',
      resolutionNote: null,
      createdAt: now,
    };
  }

  getAdminStats(requesterId: string): VoxAdminStats {
    const requester = this.getUserById(requesterId, requesterId);
    if (!requester || requester.role !== 'admin') {
      throw new Error('Accès réservé à l’administration.');
    }
    const usersCount = (this.db.prepare('SELECT COUNT(*) AS cnt FROM vox_users').get() as { cnt: number }).cnt;
    const suspendedUsersCount = (
      this.db.prepare('SELECT COUNT(*) AS cnt FROM vox_users WHERE is_suspended = 1').get() as { cnt: number }
    ).cnt;
    const postsRows = this.db
      .prepare("SELECT kind, category, hashtags_json, media_json FROM vox_posts WHERE status = 'published' AND moderation_status != 'removed'")
      .all() as { kind: string; category: string; hashtags_json: string; media_json: string }[];

    let photosCount = 0;
    let postersCount = 0;
    let audiosCount = 0;
    const tagCounts = new Map<string, number>();
    const catCounts = new Map<string, number>();

    for (const r of postsRows) {
      catCounts.set(r.category, (catCounts.get(r.category) ?? 0) + 1);
      try {
        const media = JSON.parse(r.media_json || '{}') as VoxPostMedia;
        if (media.images?.length) photosCount += media.images.length;
        if (media.poster?.path) postersCount++;
        if (media.audio?.path) audiosCount++;
        const tags = JSON.parse(r.hashtags_json || '[]') as string[];
        for (const t of tags) tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1);
      } catch {
        // ignore
      }
    }

    const commentsCount = (
      this.db.prepare('SELECT COUNT(*) AS cnt FROM vox_comments WHERE is_removed = 0').get() as { cnt: number }
    ).cnt;
    const openReportsCount = (
      this.db.prepare("SELECT COUNT(*) AS cnt FROM vox_reports WHERE status = 'open'").get() as { cnt: number }
    ).cnt;
    const messagesCount = (this.db.prepare('SELECT COUNT(*) AS cnt FROM vox_messages').get() as { cnt: number }).cnt;

    return {
      usersCount,
      suspendedUsersCount,
      postsCount: postsRows.length,
      photosCount,
      postersCount,
      audiosCount,
      commentsCount,
      openReportsCount,
      messagesCount,
      topHashtags: Array.from(tagCounts.entries())
        .map(([tag, count]) => ({ tag, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10),
      categoryCounts: Array.from(catCounts.entries())
        .map(([category, count]) => ({ category, count }))
        .sort((a, b) => b.count - a.count),
    };
  }

  adminListAllUsers(requesterId: string): VoxUser[] {
    const requester = this.getUserById(requesterId, requesterId);
    if (!requester || requester.role !== 'admin') throw new Error('Accès réservé à l’administration.');
    const rows = this.db.prepare('SELECT * FROM vox_users ORDER BY created_at DESC').all() as Record<
      string,
      unknown
    >[];
    return rows.map((r) => this.mapUserRow(r, requesterId));
  }

  adminToggleSuspendUser(requesterId: string, targetUserId: string): boolean {
    const requester = this.getUserById(requesterId, requesterId);
    if (!requester || requester.role !== 'admin') throw new Error('Accès réservé à l’administration.');
    if (requesterId === targetUserId) throw new Error('Impossible de suspendre votre propre compte.');
    const row = this.db.prepare('SELECT is_suspended FROM vox_users WHERE id = ?').get(targetUserId) as
      | { is_suspended: number }
      | undefined;
    if (!row) return false;
    const next = row.is_suspended === 1 ? 0 : 1;
    this.db.prepare('UPDATE vox_users SET is_suspended = ? WHERE id = ?').run(next, targetUserId);
    return next === 1;
  }

  adminListReports(requesterId: string): VoxReport[] {
    const requester = this.getUserById(requesterId, requesterId);
    if (!requester || requester.role !== 'admin') throw new Error('Accès réservé à l’administration.');
    const rows = this.db.prepare('SELECT * FROM vox_reports ORDER BY created_at DESC').all() as Record<
      string,
      unknown
    >[];
    return rows.map((r) => ({
      id: String(r.id),
      targetType: String(r.target_type) as VoxReport['targetType'],
      targetId: String(r.target_id),
      reporterId: String(r.reporter_id),
      reason: String(r.reason),
      status: String(r.status) as VoxReport['status'],
      resolutionNote: r.resolution_note !== null ? String(r.resolution_note) : null,
      createdAt: Number(r.created_at),
      reporter: this.getUserById(String(r.reporter_id), requesterId) ?? undefined,
    }));
  }

  adminResolveReport(
    requesterId: string,
    reportId: string,
    action: 'remove_target' | 'dismiss',
    note = ''
  ): void {
    const requester = this.getUserById(requesterId, requesterId);
    if (!requester || requester.role !== 'admin') throw new Error('Accès réservé à l’administration.');
    const rep = this.db.prepare('SELECT * FROM vox_reports WHERE id = ?').get(reportId) as
      | { target_type: string; target_id: string }
      | undefined;
    if (!rep) return;

    if (action === 'remove_target') {
      if (rep.target_type === 'post') {
        this.db.prepare("UPDATE vox_posts SET moderation_status = 'removed' WHERE id = ?").run(rep.target_id);
      } else if (rep.target_type === 'comment') {
        this.db.prepare('UPDATE vox_comments SET is_removed = 1 WHERE id = ?').run(rep.target_id);
      } else if (rep.target_type === 'user') {
        this.db.prepare('UPDATE vox_users SET is_suspended = 1 WHERE id = ?').run(rep.target_id);
      }
      this.db
        .prepare("UPDATE vox_reports SET status = 'resolved', resolution_note = ? WHERE id = ?")
        .run(note || 'Contenu modéré', reportId);
    } else {
      if (rep.target_type === 'post') {
        this.db.prepare("UPDATE vox_posts SET moderation_status = 'approved' WHERE id = ?").run(rep.target_id);
      }
      this.db
        .prepare("UPDATE vox_reports SET status = 'dismissed', resolution_note = ? WHERE id = ?")
        .run(note || 'Signalement classé sans suite', reportId);
    }
  }

  // ===================== STORIES 24H =====================

  listActiveStories(viewerId: string | null): VoxStoryGroup[] {
    const now = Date.now();
    // Nettoie automatiquement les stories expirées depuis plus de 1h
    this.db.prepare('DELETE FROM vox_stories WHERE expires_at < ?').run(now - 3600_000);

    const rows = this.db
      .prepare(
        `SELECT s.* FROM vox_stories s
         JOIN vox_users u ON u.id = s.author_id
         WHERE s.expires_at > ? AND u.is_suspended = 0
         ORDER BY s.created_at ASC`
      )
      .all(now) as Record<string, unknown>[];

    // Stories strictement réservées à soi-même et à ses amis (abonnements mutuels ou personnes suivies)
    if (!viewerId) {
      return [];
    }

    const friendsSet = new Set<string>([viewerId]);
    const fRows = this.db
      .prepare(
        `SELECT following_id AS uid FROM vox_follows WHERE follower_id = ?
         UNION
         SELECT follower_id AS uid FROM vox_follows WHERE following_id = ?`
      )
      .all(viewerId, viewerId) as { uid: string }[];
    for (const f of fRows) friendsSet.add(String(f.uid));

    const blockedSet = new Set<string>();
    const bRows = this.db
      .prepare('SELECT blocked_id FROM vox_user_blocks WHERE blocker_id = ?')
      .all(viewerId) as { blocked_id: string }[];
    for (const b of bRows) blockedSet.add(b.blocked_id);

    const groups = new Map<string, VoxStoryGroup>();
    for (const r of rows) {
      const authorId = String(r.author_id);
      if (!friendsSet.has(authorId) || blockedSet.has(authorId)) continue;
      const storyId = String(r.id);

      const viewsRow = this.db
        .prepare('SELECT COUNT(*) AS cnt FROM vox_story_views WHERE story_id = ?')
        .get(storyId) as { cnt: number };
      const viewedRow = viewerId
        ? (this.db
            .prepare('SELECT 1 FROM vox_story_views WHERE story_id = ? AND viewer_id = ?')
            .get(storyId, viewerId) as { 1: number } | undefined)
        : undefined;

      const author = this.getUserById(authorId, viewerId);
      if (!author) continue;

      const story: VoxStory = {
        id: storyId,
        authorId,
        kind: (String(r.kind) as VoxStoryKind) || 'text',
        mediaPath: r.media_path !== null ? String(r.media_path) : null,
        caption: String(r.caption ?? ''),
        bgGradient: String(r.bg_gradient ?? 'linear-gradient(145deg, #121628 0%, #4B3BFF 58%, #1CE2FF 100%)'),
        durationSec: r.duration_sec !== null && r.duration_sec !== undefined ? Number(r.duration_sec) : null,
        createdAt: Number(r.created_at),
        expiresAt: Number(r.expires_at),
        viewedByMe: viewerId === authorId ? true : Boolean(viewedRow),
        viewsCount: Number(viewsRow.cnt ?? 0),
        author,
      };

      const existing = groups.get(authorId);
      if (existing) {
        existing.stories.push(story);
        existing.hasUnviewed = existing.hasUnviewed || !story.viewedByMe;
        existing.latestAt = Math.max(existing.latestAt, story.createdAt);
      } else {
        groups.set(authorId, {
          author,
          stories: [story],
          hasUnviewed: !story.viewedByMe,
          latestAt: story.createdAt,
        });
      }
    }

    return Array.from(groups.values()).sort((a, b) => {
      if (viewerId && a.author.id === viewerId) return -1;
      if (viewerId && b.author.id === viewerId) return 1;
      if (a.hasUnviewed !== b.hasUnviewed) return a.hasUnviewed ? -1 : 1;
      return b.latestAt - a.latestAt;
    });
  }

  createStory(
    authorId: string,
    input: {
      kind: VoxStoryKind;
      mediaPath?: string | null;
      caption?: string;
      bgGradient?: string;
      durationSec?: number | null;
    }
  ): VoxStory {
    const author = this.getUserById(authorId, authorId);
    if (!author) throw new Error('Utilisateur introuvable.');
    const kind: VoxStoryKind =
      input.kind === 'image' || input.kind === 'audio' ? input.kind : 'text';
    const caption = (input.caption ?? '').trim().slice(0, 280);
    if (kind === 'text' && !caption) {
      throw new Error('Ajoutez un message pour publier votre story.');
    }
    if ((kind === 'image' || kind === 'audio') && !input.mediaPath) {
      throw new Error('Média manquant pour cette story.');
    }

    const id = crypto.randomUUID();
    const now = Date.now();
    const expiresAt = now + 24 * 60 * 60 * 1000;
    const bgGradient =
      (input.bgGradient ?? '').trim() ||
      'linear-gradient(145deg, #121628 0%, #4B3BFF 58%, #1CE2FF 100%)';
    const durationSec = typeof input.durationSec === 'number' ? input.durationSec : null;

    this.db
      .prepare(
        `INSERT INTO vox_stories (id, author_id, kind, media_path, caption, bg_gradient, duration_sec, created_at, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(id, authorId, kind, input.mediaPath ?? null, caption, bgGradient, durationSec, now, expiresAt);

    return {
      id,
      authorId,
      kind,
      mediaPath: input.mediaPath ?? null,
      caption,
      bgGradient,
      durationSec,
      createdAt: now,
      expiresAt,
      viewedByMe: true,
      viewsCount: 0,
      author,
    };
  }

  markStoryViewed(storyId: string, viewerId: string): void {
    const now = Date.now();
    this.db
      .prepare('INSERT OR IGNORE INTO vox_story_views (story_id, viewer_id, viewed_at) VALUES (?, ?, ?)')
      .run(storyId, viewerId, now);
  }

  deleteStory(storyId: string, requesterId: string): void {
    const row = this.db
      .prepare('SELECT author_id FROM vox_stories WHERE id = ?')
      .get(storyId) as { author_id: string } | undefined;
    if (!row) return;
    const requester = this.getUserById(requesterId, requesterId);
    if (row.author_id !== requesterId && requester?.role !== 'admin') {
      throw new Error('Action non autorisée.');
    }
    this.db.prepare('DELETE FROM vox_stories WHERE id = ?').run(storyId);
  }

  // ===================== GROUPES =====================

  listGroups(viewerId: string | null, query = ''): VoxGroup[] {
    const q = query.trim().toLowerCase();
    const rows = q
      ? (this.db
          .prepare(
            `SELECT * FROM vox_groups
             WHERE lower(name) LIKE ? OR lower(description) LIKE ? OR lower(category) LIKE ?
             ORDER BY created_at DESC LIMIT 200`
          )
          .all(`%${q}%`, `%${q}%`, `%${q}%`) as Record<string, unknown>[])
      : (this.db
          .prepare('SELECT * FROM vox_groups ORDER BY created_at DESC LIMIT 200')
          .all() as Record<string, unknown>[]);

    return rows.map((r) => {
      const id = String(r.id);
      const membersCount = Number(
        (this.db.prepare('SELECT COUNT(*) AS cnt FROM vox_group_members WHERE group_id = ?').get(id) as { cnt: number }).cnt ?? 0
      );
      const postsCount = Number(
        (this.db.prepare('SELECT COUNT(*) AS cnt FROM vox_group_posts WHERE group_id = ?').get(id) as { cnt: number }).cnt ?? 0
      );
      const isMember = viewerId
        ? Boolean(
            this.db
              .prepare('SELECT 1 FROM vox_group_members WHERE group_id = ? AND user_id = ?')
              .get(id, viewerId)
          )
        : false;
      const creatorId = String(r.creator_id);
      return {
        id,
        name: String(r.name),
        description: String(r.description ?? ''),
        category: String(r.category ?? 'Général'),
        privacy: String(r.privacy) === 'private' ? 'private' : 'public',
        creatorId,
        creator: this.getUserById(creatorId, viewerId) ?? undefined,
        membersCount,
        postsCount,
        isMember,
        createdAt: Number(r.created_at),
      };
    });
  }

  createGroup(
    creatorId: string,
    input: { name: string; description?: string; category?: string; privacy?: 'public' | 'private' }
  ): VoxGroup {
    const name = String(input.name ?? '').trim().slice(0, 100);
    if (name.length < 2) throw new Error('Le nom du groupe doit contenir au moins 2 caractères.');
    const description = String(input.description ?? '').trim().slice(0, 600);
    const category = String(input.category ?? 'Général').trim().slice(0, 60) || 'Général';
    const privacy = input.privacy === 'private' ? 'private' : 'public';
    const id = crypto.randomUUID();
    const now = Date.now();
    this.db
      .prepare(
        `INSERT INTO vox_groups (id, name, description, category, privacy, creator_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(id, name, description, category, privacy, creatorId, now);
    this.db
      .prepare('INSERT INTO vox_group_members (group_id, user_id, joined_at) VALUES (?, ?, ?)')
      .run(id, creatorId, now);
    return {
      id,
      name,
      description,
      category,
      privacy,
      creatorId,
      creator: this.getUserById(creatorId, creatorId) ?? undefined,
      membersCount: 1,
      postsCount: 0,
      isMember: true,
      createdAt: now,
    };
  }

  toggleGroupMembership(groupId: string, userId: string): { isMember: boolean; membersCount: number } {
    const exists = this.db.prepare('SELECT id FROM vox_groups WHERE id = ?').get(groupId);
    if (!exists) throw new Error('Groupe introuvable.');
    const member = this.db
      .prepare('SELECT 1 FROM vox_group_members WHERE group_id = ? AND user_id = ?')
      .get(groupId, userId);
    let isMember = false;
    if (member) {
      this.db
        .prepare('DELETE FROM vox_group_members WHERE group_id = ? AND user_id = ?')
        .run(groupId, userId);
      isMember = false;
    } else {
      this.db
        .prepare('INSERT INTO vox_group_members (group_id, user_id, joined_at) VALUES (?, ?, ?)')
        .run(groupId, userId, Date.now());
      isMember = true;
    }
    const membersCount = Number(
      (this.db.prepare('SELECT COUNT(*) AS cnt FROM vox_group_members WHERE group_id = ?').get(groupId) as { cnt: number }).cnt ?? 0
    );
    return { isMember, membersCount };
  }

  listGroupPosts(groupId: string, viewerId: string | null): VoxGroupPost[] {
    const grp = this.db.prepare('SELECT privacy FROM vox_groups WHERE id = ?').get(groupId) as { privacy: string } | undefined;
    if (!grp) throw new Error('Groupe introuvable.');
    if (grp.privacy === 'private') {
      const isMember = viewerId
        ? Boolean(this.db.prepare('SELECT 1 FROM vox_group_members WHERE group_id = ? AND user_id = ?').get(groupId, viewerId))
        : false;
      if (!isMember) return [];
    }
    const rows = this.db
      .prepare('SELECT * FROM vox_group_posts WHERE group_id = ? ORDER BY created_at DESC LIMIT 200')
      .all(groupId) as Record<string, unknown>[];
    return rows.map((r) => {
      const authorId = String(r.author_id);
      return {
        id: String(r.id),
        groupId: String(r.group_id),
        authorId,
        author: this.getUserById(authorId, viewerId) ?? undefined,
        body: String(r.body),
        createdAt: Number(r.created_at),
      };
    });
  }

  createGroupPost(groupId: string, authorId: string, bodyRaw: string): VoxGroupPost {
    const body = String(bodyRaw ?? '').trim().slice(0, 2000);
    if (!body) throw new Error('Le message ne peut pas être vide.');
    const exists = this.db.prepare('SELECT id FROM vox_groups WHERE id = ?').get(groupId);
    if (!exists) throw new Error('Groupe introuvable.');
    const isMember = this.db
      .prepare('SELECT 1 FROM vox_group_members WHERE group_id = ? AND user_id = ?')
      .get(groupId, authorId);
    if (!isMember) throw new Error('Rejoignez ce groupe avant de publier.');
    const id = crypto.randomUUID();
    const now = Date.now();
    this.db
      .prepare('INSERT INTO vox_group_posts (id, group_id, author_id, body, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(id, groupId, authorId, body, now);
    return {
      id,
      groupId,
      authorId,
      author: this.getUserById(authorId, authorId) ?? undefined,
      body,
      createdAt: now,
    };
  }

  // ===================== PAGES =====================

  listPages(viewerId: string | null, query = '', onlyFollowed = false): VoxPageEntity[] {
    const q = query.trim().toLowerCase();
    const rows = q
      ? (this.db
          .prepare(
            `SELECT * FROM vox_pages
             WHERE lower(name) LIKE ? OR lower(description) LIKE ? OR lower(category) LIKE ?
             ORDER BY created_at DESC LIMIT 200`
          )
          .all(`%${q}%`, `%${q}%`, `%${q}%`) as Record<string, unknown>[])
      : (this.db
          .prepare('SELECT * FROM vox_pages ORDER BY created_at DESC LIMIT 200')
          .all() as Record<string, unknown>[]);

    const mapped = rows.map((r) => {
      const id = String(r.id);
      const followersCount = Number(
        (this.db.prepare('SELECT COUNT(*) AS cnt FROM vox_page_followers WHERE page_id = ?').get(id) as { cnt: number }).cnt ?? 0
      );
      const postsCount = Number(
        (this.db.prepare('SELECT COUNT(*) AS cnt FROM vox_page_posts WHERE page_id = ?').get(id) as { cnt: number }).cnt ?? 0
      );
      const isFollowing = viewerId
        ? Boolean(
            this.db
              .prepare('SELECT 1 FROM vox_page_followers WHERE page_id = ? AND user_id = ?')
              .get(id, viewerId)
          )
        : false;
      const creatorId = String(r.creator_id);
      return {
        id,
        name: String(r.name),
        category: String(r.category ?? 'Général'),
        description: String(r.description ?? ''),
        creatorId,
        creator: this.getUserById(creatorId, viewerId) ?? undefined,
        followersCount,
        postsCount,
        isFollowing,
        createdAt: Number(r.created_at),
      };
    });
    return onlyFollowed ? mapped.filter((p) => p.isFollowing) : mapped;
  }

  createPage(
    creatorId: string,
    input: { name: string; category?: string; description?: string }
  ): VoxPageEntity {
    const name = String(input.name ?? '').trim().slice(0, 100);
    if (name.length < 2) throw new Error('Le nom de la page doit contenir au moins 2 caractères.');
    const category = String(input.category ?? 'Général').trim().slice(0, 60) || 'Général';
    const description = String(input.description ?? '').trim().slice(0, 600);
    const id = crypto.randomUUID();
    const now = Date.now();
    this.db
      .prepare(
        `INSERT INTO vox_pages (id, name, category, description, creator_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(id, name, category, description, creatorId, now);
    this.db
      .prepare('INSERT INTO vox_page_followers (page_id, user_id, followed_at) VALUES (?, ?, ?)')
      .run(id, creatorId, now);
    return {
      id,
      name,
      category,
      description,
      creatorId,
      creator: this.getUserById(creatorId, creatorId) ?? undefined,
      followersCount: 1,
      postsCount: 0,
      isFollowing: true,
      createdAt: now,
    };
  }

  togglePageFollow(pageId: string, userId: string): { isFollowing: boolean; followersCount: number } {
    const exists = this.db.prepare('SELECT id FROM vox_pages WHERE id = ?').get(pageId);
    if (!exists) throw new Error('Page introuvable.');
    const existing = this.db
      .prepare('SELECT 1 FROM vox_page_followers WHERE page_id = ? AND user_id = ?')
      .get(pageId, userId);
    let isFollowing = false;
    if (existing) {
      this.db
        .prepare('DELETE FROM vox_page_followers WHERE page_id = ? AND user_id = ?')
        .run(pageId, userId);
      isFollowing = false;
    } else {
      this.db
        .prepare('INSERT INTO vox_page_followers (page_id, user_id, followed_at) VALUES (?, ?, ?)')
        .run(pageId, userId, Date.now());
      isFollowing = true;
    }
    const followersCount = Number(
      (this.db.prepare('SELECT COUNT(*) AS cnt FROM vox_page_followers WHERE page_id = ?').get(pageId) as { cnt: number }).cnt ?? 0
    );
    return { isFollowing, followersCount };
  }

  listPagePosts(pageId: string, viewerId: string | null): VoxPagePost[] {
    const rows = this.db
      .prepare('SELECT * FROM vox_page_posts WHERE page_id = ? ORDER BY created_at DESC LIMIT 200')
      .all(pageId) as Record<string, unknown>[];
    return rows.map((r) => {
      const authorId = String(r.author_id);
      return {
        id: String(r.id),
        pageId: String(r.page_id),
        authorId,
        author: this.getUserById(authorId, viewerId) ?? undefined,
        body: String(r.body),
        createdAt: Number(r.created_at),
      };
    });
  }

  createPagePost(pageId: string, authorId: string, bodyRaw: string): VoxPagePost {
    const body = String(bodyRaw ?? '').trim().slice(0, 2000);
    if (!body) throw new Error('Le message ne peut pas être vide.');
    const page = this.db.prepare('SELECT creator_id FROM vox_pages WHERE id = ?').get(pageId) as
      | { creator_id: string }
      | undefined;
    if (!page) throw new Error('Page introuvable.');
    if (page.creator_id !== authorId) {
      throw new Error('Seul le créateur de cette page peut y publier.');
    }
    const id = crypto.randomUUID();
    const now = Date.now();
    this.db
      .prepare('INSERT INTO vox_page_posts (id, page_id, author_id, body, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(id, pageId, authorId, body, now);
    return {
      id,
      pageId,
      authorId,
      author: this.getUserById(authorId, authorId) ?? undefined,
      body,
      createdAt: now,
    };
  }
}
