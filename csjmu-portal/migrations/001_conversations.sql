-- Migration: 001_conversations.sql
-- Add persistent conversation management tables for ChatGPT-style chat
-- Run this against your Supabase PostgreSQL instance

-- ════════════════════════════════════════════════════════
-- CONVERSATION MANAGEMENT TABLES
-- ════════════════════════════════════════════════════════

-- 1. conversations — each chat thread owned by a student
CREATE TABLE IF NOT EXISTS conversations (
    id           VARCHAR(36)  PRIMARY KEY,
    roll_number  VARCHAR(20)  REFERENCES student_profiles(roll_number) ON DELETE CASCADE,
    title        VARCHAR(255) NOT NULL DEFAULT 'New Chat',
    created_at   TIMESTAMPTZ  DEFAULT NOW(),
    updated_at   TIMESTAMPTZ  DEFAULT NOW()
);

-- Fast lookup: all conversations for a user, sorted by most recent
CREATE INDEX IF NOT EXISTS conversations_roll_idx 
ON conversations(roll_number, updated_at DESC);

-- 2. messages — individual messages within a conversation
CREATE TABLE IF NOT EXISTS messages (
    id               VARCHAR(36)  PRIMARY KEY,
    conversation_id  VARCHAR(36)  REFERENCES conversations(id) ON DELETE CASCADE,
    role             VARCHAR(10)  CHECK (role IN ('user', 'assistant', 'system')) NOT NULL,
    content          TEXT         NOT NULL,
    sources          JSONB        DEFAULT '[]',
    created_at       TIMESTAMPTZ  DEFAULT NOW()
);

-- Fast lookup: all messages in a conversation, in chronological order
CREATE INDEX IF NOT EXISTS messages_conv_idx 
ON messages(conversation_id, created_at ASC);
