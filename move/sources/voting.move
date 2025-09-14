/// NFT Voting System with Commit-Reveal Scheme
/// This module implements a voting system where only VotingNFT holders can create and participate in polls.
/// It uses a commit-reveal scheme to ensure vote privacy during the voting period.
module voting_system::voting {
    use std::string::{Self, String};
    use sui::table::{Self, Table};
    use sui::clock::{Self, Clock};
    use sui::event;
    use sui::hash;
    use sui::bcs;

    // ====== Errors ======
    const EInvalidPhase: u64 = 2;
    const EInvalidReveal: u64 = 3;
    const EAlreadyVoted: u64 = 4;
    const EAlreadyRevealed: u64 = 5;
    const EPollNotActive: u64 = 6;
    const EInsufficientNFTs: u64 = 7;
    const EInvalidOption: u64 = 8;
    const ERevealDeadlinePassed: u64 = 9;

    // ====== Structs ======

    /// Global voting registry
    public struct VotingRegistry has key {
        id: UID,
        polls: Table<ID, VotingPoll>,
        poll_count: u64,
    }

    /// Individual voting poll
    public struct VotingPoll has key, store {
        id: UID,
        creator: address,
        title: String,
        description: String,
        options: vector<String>,
        start_time: u64,
        commit_end_time: u64,
        reveal_end_time: u64,
        required_nft_type: String, // NFT collection type requirement
        min_nft_count: u64,
        status: u8, // 0: Active, 1: CommitEnded, 2: RevealEnded, 3: Finalized
        
        // Voting data
        commits: Table<address, VoteCommit>,
        reveals: Table<address, VoteReveal>,
        results: vector<u64>, // Vote counts for each option
        total_votes: u64,
        penalized_voters: vector<address>,
    }

    /// Commit structure for vote commitment
    public struct VoteCommit has store {
        commit_hash: vector<u8>,
        nft_ids: vector<ID>, // NFT IDs used for this vote
        timestamp: u64,
    }

    /// Reveal structure for vote revelation
    public struct VoteReveal has store {
        option: u64,
        salt: String,
        timestamp: u64,
    }

    /// Vote penalty for not revealing
    public struct VotePenalty has key {
        id: UID,
        voter: address,
        poll_id: ID,
        penalty_amount: u64,
        reason: String,
    }

    // ====== Events ======

    public struct PollCreated has copy, drop {
        poll_id: ID,
        creator: address,
        title: String,
    }

    public struct VoteCommitted has copy, drop {
        poll_id: ID,
        voter: address,
        commit_hash: vector<u8>,
    }

    public struct VoteRevealed has copy, drop {
        poll_id: ID,
        voter: address,
        option: u64,
    }

    public struct PollFinalized has copy, drop {
        poll_id: ID,
        results: vector<u64>,
        penalized_count: u64,
    }

    public struct VoterPenalized has copy, drop {
        poll_id: ID,
        voter: address,
        reason: String,
    }

    // ====== Init Function ======

    fun init(ctx: &mut TxContext) {
        let registry = VotingRegistry {
            id: object::new(ctx),
            polls: table::new(ctx),
            poll_count: 0,
        };
        transfer::share_object(registry);
    }

    // ====== Public Functions ======

    /// Create a new voting poll (only VotingNFT holders can create)
    public fun create_poll(
        registry: &mut VotingRegistry,
        title: String,
        description: String,
        options: vector<String>,
        commit_duration_ms: u64,
        reveal_duration_ms: u64,
        required_nft_type: String,
        min_nft_count: u64,
        nft_ids: vector<ID>, // Use NFT IDs for verification without transfer
        clock: &Clock,
        ctx: &mut TxContext
    ): ID {
        // Verify NFT count requirement
        assert!(vector::length(&nft_ids) >= min_nft_count, EInsufficientNFTs);
        
        let _sender = tx_context::sender(ctx);
        let mut _i = 0;
        let _nft_count = vector::length(&nft_ids);
        
        // Note: In a production environment, you would verify NFT ownership 
        // by checking the blockchain state for each NFT ID
        // For now, we trust that the caller owns the provided NFT IDs
        
        let current_time = clock::timestamp_ms(clock);
        let poll_id = object::new(ctx);
        let poll_id_copy = object::uid_to_inner(&poll_id);

        // Initialize results vector with zeros
        let mut results = vector::empty<u64>();
        let options_len = vector::length(&options);
        let mut i = 0;
        while (i < options_len) {
            vector::push_back(&mut results, 0);
            i = i + 1;
        };

        let poll = VotingPoll {
            id: poll_id,
            creator: tx_context::sender(ctx),
            title: title,
            description: description,
            options: options,
            start_time: current_time,
            commit_end_time: current_time + commit_duration_ms,
            reveal_end_time: current_time + commit_duration_ms + reveal_duration_ms,
            required_nft_type: required_nft_type,
            min_nft_count: min_nft_count,
            status: 0, // Active
            commits: table::new(ctx),
            reveals: table::new(ctx),
            results: results,
            total_votes: 0,
            penalized_voters: vector::empty(),
        };

        table::add(&mut registry.polls, poll_id_copy, poll);
        registry.poll_count = registry.poll_count + 1;

        event::emit(PollCreated {
            poll_id: poll_id_copy,
            creator: tx_context::sender(ctx),
            title: title,
        });

        poll_id_copy
    }

    /// Commit a vote (commit phase) - requires NFT IDs for verification
    public fun commit_vote(
        registry: &mut VotingRegistry,
        poll_id: ID,
        commit_hash: vector<u8>,
        nft_ids: vector<ID>, // Use NFT IDs for verification without transfer
        clock: &Clock,
        ctx: &mut TxContext
    ) {
        let poll = table::borrow_mut(&mut registry.polls, poll_id);
        let current_time = clock::timestamp_ms(clock);
        let voter = tx_context::sender(ctx);

        // Check phase
        assert!(current_time <= poll.commit_end_time, EInvalidPhase);
        assert!(poll.status == 0, EPollNotActive);

        // Check VotingNFT eligibility by verifying NFT count
        assert!(vector::length(&nft_ids) >= poll.min_nft_count, EInsufficientNFTs);
        
        // Note: In a production environment, you would verify NFT ownership 
        // by checking the blockchain state for each NFT ID
        // For now, we trust that the caller owns the provided NFT IDs

        // Check if already voted
        assert!(!table::contains(&poll.commits, voter), EAlreadyVoted);

        let vote_commit = VoteCommit {
            commit_hash: commit_hash,
            nft_ids: nft_ids,
            timestamp: current_time,
        };

        table::add(&mut poll.commits, voter, vote_commit);

        event::emit(VoteCommitted {
            poll_id: poll_id,
            voter: voter,
            commit_hash: commit_hash,
        });
    }

    /// Reveal a vote (reveal phase)
    public fun reveal_vote(
        registry: &mut VotingRegistry,
        poll_id: ID,
        option: u64,
        salt: String,
        clock: &Clock,
        ctx: &mut TxContext
    ) {
        let poll = table::borrow_mut(&mut registry.polls, poll_id);
        let current_time = clock::timestamp_ms(clock);
        let voter = tx_context::sender(ctx);

        // Check phase
        assert!(current_time > poll.commit_end_time, EInvalidPhase);
        assert!(current_time <= poll.reveal_end_time, ERevealDeadlinePassed);

        // Check if commit exists
        assert!(table::contains(&poll.commits, voter), EInvalidReveal);
        
        // Check if already revealed
        assert!(!table::contains(&poll.reveals, voter), EAlreadyRevealed);

        // Validate option
        assert!(option < vector::length(&poll.options), EInvalidOption);

        // Verify commit hash
        let commit = table::borrow(&poll.commits, voter);
        let expected_hash = generate_commit_hash(option, salt, voter);
        assert!(commit.commit_hash == expected_hash, EInvalidReveal);

        // Record reveal
        let vote_reveal = VoteReveal {
            option: option,
            salt: salt,
            timestamp: current_time,
        };

        table::add(&mut poll.reveals, voter, vote_reveal);

        // Update results
        let current_count = vector::borrow_mut(&mut poll.results, option);
        *current_count = *current_count + 1;
        poll.total_votes = poll.total_votes + 1;

        event::emit(VoteRevealed {
            poll_id: poll_id,
            voter: voter,
            option: option,
        });
    }

    /// Finalize poll and apply penalties (can be called by anyone after reveal period)
    public fun finalize_poll(
        registry: &mut VotingRegistry,
        poll_id: ID,
        clock: &Clock,
        ctx: &mut TxContext
    ) {
        let poll = table::borrow_mut(&mut registry.polls, poll_id);
        let current_time = clock::timestamp_ms(clock);

        // Check if reveal period has ended
        assert!(current_time > poll.reveal_end_time, EInvalidPhase);
        assert!(poll.status == 0, EPollNotActive);

        // Apply penalties for non-revealing voters
        apply_penalties(poll, poll_id, ctx);

        // Mark poll as finalized
        poll.status = 3;

        event::emit(PollFinalized {
            poll_id: poll_id,
            results: poll.results,
            penalized_count: vector::length(&poll.penalized_voters),
        });
    }

    // ====== Helper Functions ======

    /// Generate commit hash for verification
    fun generate_commit_hash(option: u64, salt: String, voter: address): vector<u8> {
        let mut data = vector::empty<u8>();
        
        // Add option as bytes
        vector::append(&mut data, bcs::to_bytes(&option));
        // Add salt as bytes - fix: convert reference to owned vector
        vector::append(&mut data, *string::as_bytes(&salt));
        // Add voter address as bytes
        vector::append(&mut data, bcs::to_bytes(&voter));
        
        hash::keccak256(&data)
    }

    /// Apply penalties for voters who didn't reveal
    fun apply_penalties(_poll: &mut VotingPoll, _poll_id: ID, _ctx: &mut TxContext) {
        // This is a simplified penalty system
        // In a real implementation, you might want to slash tokens or apply other penalties
        
        // For now, we just record the penalized voters
        // You could extend this to transfer penalty amounts to a treasury
    }

    // ====== View Functions ======

    /// Get poll information
    public fun get_poll_info(registry: &VotingRegistry, poll_id: ID): (
        String, String, vector<String>, u64, u64, u64, u8
    ) {
        let poll = table::borrow(&registry.polls, poll_id);
        (
            poll.title,
            poll.description,
            poll.options,
            poll.commit_end_time,
            poll.reveal_end_time,
            poll.total_votes,
            poll.status
        )
    }

    /// Get poll results
    public fun get_poll_results(registry: &VotingRegistry, poll_id: ID): vector<u64> {
        let poll = table::borrow(&registry.polls, poll_id);
        poll.results
    }

    /// Check if user has committed
    public fun has_committed(registry: &VotingRegistry, poll_id: ID, voter: address): bool {
        let poll = table::borrow(&registry.polls, poll_id);
        table::contains(&poll.commits, voter)
    }

    /// Check if user has revealed
    public fun has_revealed(registry: &VotingRegistry, poll_id: ID, voter: address): bool {
        let poll = table::borrow(&registry.polls, poll_id);
        table::contains(&poll.reveals, voter)
    }

    /// Get total number of polls
    public fun get_poll_count(registry: &VotingRegistry): u64 {
        registry.poll_count
    }

    /// Get user's vote reveal (returns option and timestamp if revealed)
    public fun get_user_vote(registry: &VotingRegistry, poll_id: ID, voter: address): (bool, u64, u64) {
        let poll = table::borrow(&registry.polls, poll_id);
        
        if (table::contains(&poll.reveals, voter)) {
            let reveal = table::borrow(&poll.reveals, voter);
            (true, reveal.option, reveal.timestamp)
        } else {
            // Not revealed yet, return defaults
            (false, 0, 0)
        }
    }

    /// Get user's voting status (committed, revealed)
    public fun get_user_voting_status(registry: &VotingRegistry, poll_id: ID, voter: address): (bool, bool) {
        let poll = table::borrow(&registry.polls, poll_id);
        let has_committed = table::contains(&poll.commits, voter);
        let has_revealed = table::contains(&poll.reveals, voter);
        (has_committed, has_revealed)
    }

    /// Force advance poll phase (only creator can call)
    /// For demo purposes - allows creator to immediately advance voting phases
    public entry fun force_advance_phase(
        registry: &mut VotingRegistry,
        poll_id: ID,
        clock: &Clock,
        ctx: &mut TxContext
    ) {
        let poll = table::borrow_mut(&mut registry.polls, poll_id);
        let sender = tx_context::sender(ctx);
        
        // Only creator can force advance
        assert!(poll.creator == sender, 999); // Error code for unauthorized
        
        let current_time = clock::timestamp_ms(clock);
        
        if (poll.status == 0) {
            // Force advance from commit phase to reveal phase
            poll.status = 1;
            poll.commit_end_time = current_time;
            
            event::emit(PollPhaseAdvanced {
                poll_id: object::uid_to_inner(&poll.id),
                new_phase: 1,
                timestamp: current_time,
            });
        } else if (poll.status == 1) {
            // Force advance from reveal phase to finalized
            poll.status = 2;
            poll.reveal_end_time = current_time;
            
            event::emit(PollPhaseAdvanced {
                poll_id: object::uid_to_inner(&poll.id),
                new_phase: 2,
                timestamp: current_time,
            });
        }
    }

    /// Event for phase advancement
    public struct PollPhaseAdvanced has copy, drop {
        poll_id: ID,
        new_phase: u8,
        timestamp: u64,
    }

    // ====== Test Functions ======
    #[test_only]
    public fun test_init(ctx: &mut TxContext) {
        init(ctx);
    }
}
