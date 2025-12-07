// Copyright (c) Mysten Labs, Inc.
// Modifications Copyright (c) 2024 IOTA Stiftung
// SPDX-License-Identifier: Apache-2.0

/// Enhanced Timeline Module with Security & Features
/// - Access control for post deletion/editing
/// - Content validation on-chain
/// - Spam prevention
/// - Post metadata (edited flag, timestamps)
/// - Reaction/Like system
#[allow(duplicate_alias)]
module mjtimeline::timeline_v2 {
    use std::string::String;
    use std::vector;
    use iota::table::{Self, Table};
    use iota::event;
    use iota::object::{Self, UID};
    use iota::transfer;
    use iota::tx_context::TxContext;
    use iota::clock::Clock;

    // ============================================================================
    // CONSTANTS
    // ============================================================================
    
    const MAX_CONTENT_LENGTH: u64 = 500;
    const MIN_CONTENT_LENGTH: u64 = 1;
    const MAX_POSTS_PER_TIMELINE: u64 = 100000;
    
    // Error codes
    const E_CONTENT_TOO_LONG: u64 = 1;
    const E_CONTENT_TOO_SHORT: u64 = 2;
    const E_UNAUTHORIZED: u64 = 4;
    const E_TIMELINE_FULL: u64 = 5;
    const E_POST_NOT_FOUND: u64 = 6;
    const E_INVALID_REACTION: u64 = 7;

    // ============================================================================
    // STRUCTS
    // ============================================================================

    /// Enhanced Post struct with metadata
    public struct Post has store, copy, drop {
        author: address,
        content: String,
        timestamp: u64,
        likes_count: u64,
        is_edited: bool,
        edited_at: u64,
    }

    /// Reaction/Like tracking
    public struct Reaction has store, copy, drop {
        user: address,
        reaction_type: u8, // 1: Like, 2: Love, 3: Fire
        timestamp: u64,
    }

    /// The enhanced timeline object
    public struct Timeline has key {
        id: UID,
        posts: Table<u64, Post>,
        post_count: u64,
        reactions: Table<u64, vector<Reaction>>, // post_id -> [Reactions]
        creator: address,
        created_at: u64,
        last_post_id: u64,
        is_active: bool,
    }

    // ============================================================================
    // EVENTS
    // ============================================================================

    public struct PostCreated has copy, drop {
        id: u64,
        author: address,
        content: String,
        timestamp: u64,
    }

    public struct PostEdited has copy, drop {
        id: u64,
        author: address,
        edited_at: u64,
    }

    public struct PostDeleted has copy, drop {
        id: u64,
        author: address,
        deleted_at: u64,
    }

    public struct PostReacted has copy, drop {
        post_id: u64,
        user: address,
        reaction_type: u8,
        timestamp: u64,
    }

    // ============================================================================
    // VALIDATION FUNCTIONS
    // ============================================================================

    /// Validate content length
    fun validate_content(content: &String) {
        let bytes = content.as_bytes();
        let length = vector::length(bytes);
        
        assert!(
            length >= MIN_CONTENT_LENGTH,
            E_CONTENT_TOO_SHORT
        );
        assert!(
            length <= MAX_CONTENT_LENGTH,
            E_CONTENT_TOO_LONG
        );
    }

    /// Validate reaction type (1-3: Like, Love, Fire)
    fun validate_reaction(reaction_type: u8) {
        assert!(
            reaction_type >= 1 && reaction_type <= 3,
            E_INVALID_REACTION
        );
    }

    // ============================================================================
    // PUBLIC FUNCTIONS
    // ============================================================================

    /// Create and share a new Timeline
    public fun create_timeline(clock: &Clock, ctx: &mut TxContext) {
        let now = iota::clock::timestamp_ms(clock);
        transfer::share_object(Timeline {
            id: object::new(ctx),
            posts: table::new(ctx),
            post_count: 0,
            reactions: table::new(ctx),
            creator: ctx.sender(),
            created_at: now,
            last_post_id: 0,
            is_active: true,
        })
    }

    /// Create a new post with validation
    public fun create_post(
        timeline: &mut Timeline,
        content: String,
        clock: &iota::clock::Clock,
        ctx: &mut TxContext
    ) {
        assert!(timeline.is_active, 5); // Timeline is not active
        assert!(
            timeline.post_count < MAX_POSTS_PER_TIMELINE,
            E_TIMELINE_FULL
        );
        
        validate_content(&content);
        
        let post_id = timeline.post_count;
        let author = ctx.sender();
        let timestamp = iota::clock::timestamp_ms(clock);
        
        let new_post = Post {
            author,
            content,
            timestamp,
            likes_count: 0,
            is_edited: false,
            edited_at: 0,
        };

        table::add(&mut timeline.posts, post_id, new_post);
        table::add(&mut timeline.reactions, post_id, vector::empty());
        timeline.post_count = timeline.post_count + 1;
        timeline.last_post_id = post_id;

        event::emit(PostCreated {
            id: post_id,
            author,
            content,
            timestamp
        });
    }

    /// Edit a post (only by author)
    public fun edit_post(
        timeline: &mut Timeline,
        post_id: u64,
        new_content: String,
        clock: &iota::clock::Clock,
        ctx: &mut TxContext
    ) {
        assert!(timeline.is_active, 5);
        assert!(table::contains(&timeline.posts, post_id), E_POST_NOT_FOUND);
        
        validate_content(&new_content);
        
        let post = table::borrow_mut(&mut timeline.posts, post_id);
        assert!(post.author == ctx.sender(), E_UNAUTHORIZED);
        
        post.content = new_content;
        post.is_edited = true;
        post.edited_at = iota::clock::timestamp_ms(clock);

        event::emit(PostEdited {
            id: post_id,
            author: ctx.sender(),
            edited_at: post.edited_at,
        });
    }

    /// Delete a post (only by author or timeline creator)
    public fun delete_post(
        timeline: &mut Timeline,
        post_id: u64,
        ctx: &mut TxContext
    ) {
        assert!(timeline.is_active, 5);
        assert!(table::contains(&timeline.posts, post_id), E_POST_NOT_FOUND);
        
        let post = table::borrow(&timeline.posts, post_id);
        let sender = ctx.sender();
        assert!(
            post.author == sender || timeline.creator == sender,
            E_UNAUTHORIZED
        );
        
        let deleted_post = table::remove(&mut timeline.posts, post_id);
        let _ = table::remove(&mut timeline.reactions, post_id);

        event::emit(PostDeleted {
            id: post_id,
            author: deleted_post.author,
            deleted_at: deleted_post.timestamp,
        });
    }

    /// Add a reaction to a post
    public fun add_reaction(
        timeline: &mut Timeline,
        post_id: u64,
        reaction_type: u8,
        clock: &iota::clock::Clock,
        ctx: &mut TxContext
    ) {
        assert!(timeline.is_active, 5);
        assert!(table::contains(&timeline.posts, post_id), E_POST_NOT_FOUND);
        validate_reaction(reaction_type);
        
        let user = ctx.sender();
        let timestamp = iota::clock::timestamp_ms(clock);
        
        // Update post likes count
        let post = table::borrow_mut(&mut timeline.posts, post_id);
        post.likes_count = post.likes_count + 1;
        
        // Add reaction to reactions table
        let reactions = table::borrow_mut(&mut timeline.reactions, post_id);
        let new_reaction = Reaction {
            user,
            reaction_type,
            timestamp,
        };
        vector::push_back(reactions, new_reaction);

        event::emit(PostReacted {
            post_id,
            user,
            reaction_type,
            timestamp,
        });
    }

    // ============================================================================
    // GETTER FUNCTIONS
    // ============================================================================

    /// Get a specific post
    public fun get_post(timeline: &Timeline, id: u64): &Post {
        assert!(table::contains(&timeline.posts, id), E_POST_NOT_FOUND);
        &timeline.posts[id]
    }

    /// Get post count
    public fun get_post_count(timeline: &Timeline): u64 {
        timeline.post_count
    }

    /// Get post reactions count
    public fun get_post_reactions_count(
        timeline: &Timeline,
        post_id: u64
    ): u64 {
        assert!(table::contains(&timeline.reactions, post_id), E_POST_NOT_FOUND);
        vector::length(&timeline.reactions[post_id])
    }

    /// Check if user has reacted to a post
    public fun has_user_reacted(
        timeline: &Timeline,
        post_id: u64,
        user: address
    ): bool {
        if (!table::contains(&timeline.reactions, post_id)) {
            return false
        };
        
        let reactions = &timeline.reactions[post_id];
        let mut i = 0;
        let len = vector::length(reactions);
        
        while (i < len) {
            let reaction = vector::borrow(reactions, i);
            if (reaction.user == user) {
                return true
            };
            i = i + 1;
        };
        
        false
    }

    /// Deactivate timeline (only by creator)
    public fun deactivate_timeline(
        timeline: &mut Timeline,
        ctx: &mut TxContext
    ) {
        assert!(timeline.creator == ctx.sender(), E_UNAUTHORIZED);
        timeline.is_active = false;
    }

    /// Reactivate timeline (only by creator)
    public fun reactivate_timeline(
        timeline: &mut Timeline,
        ctx: &mut TxContext
    ) {
        assert!(timeline.creator == ctx.sender(), E_UNAUTHORIZED);
        timeline.is_active = true;
    }
}
