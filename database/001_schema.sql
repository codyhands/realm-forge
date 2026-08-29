-- Enable extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    display_name VARCHAR(100) NOT NULL,
    avatar_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    is_active BOOLEAN DEFAULT true
);
CREATE TABLE universes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL, description TEXT,
    genre VARCHAR(100), status VARCHAR(50) DEFAULT 'active',
    total_word_count INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE series (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    universe_id UUID NOT NULL REFERENCES universes(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL, sort_order INTEGER DEFAULT 0,
    status VARCHAR(50) DEFAULT 'active',
    created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE books (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    series_id UUID NOT NULL REFERENCES series(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL, word_count INTEGER DEFAULT 0,
    status VARCHAR(50) DEFAULT 'draft', sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE arcs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    book_id UUID NOT NULL REFERENCES books(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL, sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE chapters (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    arc_id UUID NOT NULL REFERENCES arcs(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL, word_count INTEGER DEFAULT 0,
    status VARCHAR(50) DEFAULT 'draft', sort_order INTEGER DEFAULT 0,
    pov_character_id UUID, timeline_date VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE scenes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    chapter_id UUID NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
    title VARCHAR(255), content TEXT, word_count INTEGER DEFAULT 0,
    status VARCHAR(50) DEFAULT 'draft', sort_order INTEGER DEFAULT 0,
    location_id UUID, time_of_day VARCHAR(50), emotional_tone VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE characters (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    universe_id UUID NOT NULL REFERENCES universes(id) ON DELETE CASCADE,
    full_name VARCHAR(255) NOT NULL,
    physical_description JSONB DEFAULT '{}',
    personality_traits TEXT[], core_motivation TEXT, deepest_fear TEXT,
    skills TEXT[], powers_description TEXT, power_rules TEXT,
    dialogue_style TEXT, character_arc TEXT,
    status VARCHAR(50) DEFAULT 'active',
    created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE locations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    universe_id UUID NOT NULL REFERENCES universes(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL, location_type VARCHAR(100),
    description TEXT, geography TEXT, culture JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE lore_entries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    universe_id UUID NOT NULL REFERENCES universes(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL, classification VARCHAR(100),
    description TEXT NOT NULL, era VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT NOW()
);
-- AI Memory System — vector embeddings for semantic search
CREATE TABLE memory_chunks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    universe_id UUID NOT NULL REFERENCES universes(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    embedding vector(768),
    memory_tier VARCHAR(50) NOT NULL,
    source_type VARCHAR(100), source_id UUID,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX memory_embedding_idx ON memory_chunks
    USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);
CREATE TABLE generated_images (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    universe_id UUID NOT NULL REFERENCES universes(id) ON DELETE CASCADE,
    image_url TEXT NOT NULL, image_type VARCHAR(100),
    prompt_used TEXT, model_used VARCHAR(100),
    linked_character_id UUID REFERENCES characters(id),
    linked_scene_id UUID REFERENCES scenes(id),
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE continuity_reports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    universe_id UUID REFERENCES universes(id),
    status VARCHAR(20) NOT NULL,
    issues JSONB DEFAULT '[]',
    suggestions JSONB DEFAULT '[]',
    created_at TIMESTAMPTZ DEFAULT NOW()
);