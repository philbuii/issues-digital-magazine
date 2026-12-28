/**
 * Database types for the Supabase client, matching supabase/migrations.
 * Written by hand in the `supabase gen types typescript` format; regenerate with
 *   npx supabase gen types typescript --project-id <ref> > src/lib/supabase/database.types.ts
 * after a migration (then run `npm run format`).
 */
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: '13.0.5'
  }
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          username: string | null
          display_name: string
          avatar_url: string | null
          created_at: string
        }
        Insert: {
          id: string
          username?: string | null
          display_name: string
          avatar_url?: string | null
          created_at?: string
        }
        Update: {
          username?: string | null
          display_name?: string
          avatar_url?: string | null
        }
        Relationships: []
      }
      magazines: {
        Row: {
          id: string
          title: string
          type: Database['public']['Enums']['magazine_type']
          owner_id: string
          visibility: Database['public']['Enums']['magazine_visibility']
          invite_code: string | null
          reader_look: Json
          created_at: string
        }
        Insert: {
          id?: string
          title: string
          type?: Database['public']['Enums']['magazine_type']
          owner_id: string
          visibility?: Database['public']['Enums']['magazine_visibility']
          invite_code?: string | null
          reader_look?: Json
          created_at?: string
        }
        Update: {
          title?: string
          visibility?: Database['public']['Enums']['magazine_visibility']
        }
        Relationships: [
          {
            foreignKeyName: 'magazines_owner_id_fkey'
            columns: ['owner_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      magazine_members: {
        Row: {
          magazine_id: string
          user_id: string
          joined_at: string
        }
        Insert: {
          magazine_id: string
          user_id: string
          joined_at?: string
        }
        Update: {
          joined_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'magazine_members_magazine_id_fkey'
            columns: ['magazine_id']
            isOneToOne: false
            referencedRelation: 'magazines'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'magazine_members_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      issues: {
        Row: {
          id: string
          magazine_id: string
          number: number
          title: string
          status: Database['public']['Enums']['issue_status']
          edit_deadline: string
          published_at: string | null
          table_of_contents: Json | null
          cover_design: Json | null
          cover_asset_ids: string[]
          cover_locked_by: string | null
          cover_locked_at: string | null
          created_at: string
          reader_look: Json
        }
        Insert: {
          id?: string
          magazine_id: string
          number: number
          title?: string
          status?: Database['public']['Enums']['issue_status']
          edit_deadline?: string
        }
        Update: {
          title?: string
          edit_deadline?: string
        }
        Relationships: [
          {
            foreignKeyName: 'issues_magazine_id_fkey'
            columns: ['magazine_id']
            isOneToOne: false
            referencedRelation: 'magazines'
            referencedColumns: ['id']
          },
        ]
      }
      spreads: {
        Row: {
          id: string
          issue_id: string
          /** Null for an anonymous page kept after its owner deleted their account. */
          owner_id: string | null
          created_at: string
          position: number | null
          cover_thumbnail_asset_id: string | null
          title: string
        }
        Insert: {
          issue_id: string
          owner_id: string
        }
        Update: {
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: 'spreads_issue_id_fkey'
            columns: ['issue_id']
            isOneToOne: false
            referencedRelation: 'issues'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'spreads_owner_id_fkey'
            columns: ['owner_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      spread_versions: {
        Row: {
          id: string
          spread_id: string
          design: Json
          asset_ids: string[]
          created_at: string
        }
        Insert: {
          spread_id: string
          design: Json
        }
        Update: Record<string, never>
        Relationships: [
          {
            foreignKeyName: 'spread_versions_spread_id_fkey'
            columns: ['spread_id']
            isOneToOne: false
            referencedRelation: 'spreads'
            referencedColumns: ['id']
          },
        ]
      }
      assets: {
        Row: {
          id: string
          /** Null for an upload kept on an anonymous page after its owner was deleted. */
          owner_id: string | null
          /** The R2 folder (users/<folder_id>/...); stays when the owner is deleted. */
          folder_id: string
          type: Database['public']['Enums']['asset_type']
          ext: string
          mime_type: string
          size_bytes: number
          width: number | null
          height: number | null
          created_at: string
        }
        Insert: {
          id?: string
          owner_id: string
          type: Database['public']['Enums']['asset_type']
          ext: string
          mime_type: string
          size_bytes: number
          width?: number | null
          height?: number | null
        }
        Update: Record<string, never>
        Relationships: []
      }
      issue_comments: {
        Row: {
          id: string
          issue_id: string
          parent_id: string | null
          author_id: string | null
          body: string | null
          created_at: string
          edited_at: string | null
          deleted_at: string | null
        }
        Insert: {
          issue_id: string
          parent_id?: string | null
          body: string
        }
        Update: {
          body?: string
        }
        Relationships: [
          {
            foreignKeyName: 'issue_comments_issue_id_fkey'
            columns: ['issue_id']
            isOneToOne: false
            referencedRelation: 'issues'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'issue_comments_parent_id_fkey'
            columns: ['parent_id']
            isOneToOne: false
            referencedRelation: 'issue_comments'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'issue_comments_author_id_fkey'
            columns: ['author_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      issue_comment_reactions: {
        Row: {
          comment_id: string
          user_id: string
          emoji: string
          created_at: string
        }
        Insert: {
          comment_id: string
          emoji: string
        }
        Update: Record<string, never>
        Relationships: [
          {
            foreignKeyName: 'issue_comment_reactions_comment_id_fkey'
            columns: ['comment_id']
            isOneToOne: false
            referencedRelation: 'issue_comments'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'issue_comment_reactions_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      issue_comment_reads: {
        Row: {
          issue_id: string
          user_id: string
          last_read_at: string
        }
        Insert: Record<string, never>
        Update: Record<string, never>
        Relationships: []
      }
      signup_invites: {
        Row: {
          id: string
          code: string
          note: string | null
          max_uses: number | null
          use_count: number
          expires_at: string | null
          revoked_at: string | null
          created_by: string | null
          created_at: string
        }
        Insert: Record<string, never>
        Update: Record<string, never>
        Relationships: []
      }
      invite_requests: {
        Row: {
          id: string
          name: string
          email: string
          message: string | null
          created_at: string
        }
        Insert: Record<string, never>
        Update: Record<string, never>
        Relationships: []
      }
    }
    Views: {
      library_issues: {
        Row: {
          id: string | null
          magazine_id: string | null
          magazine_title: string | null
          number: number | null
          title: string | null
          published_at: string | null
          spread_count: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      create_magazine: {
        Args: { p_title: string; p_type: Database['public']['Enums']['magazine_type'] }
        Returns: string
      }
      magazine_by_invite: {
        Args: { p_code: string }
        Returns: { id: string; title: string; is_member: boolean }[]
      }
      join_magazine: { Args: { p_code: string }; Returns: string }
      rotate_invite_code: { Args: { p_magazine_id: string }; Returns: string }
      leave_magazine: { Args: { p_magazine_id: string }; Returns: undefined }
      set_issue_look: { Args: { p_issue_id: string; p_look: Json }; Returns: undefined }
      create_issue: { Args: { p_magazine_id: string }; Returns: string }
      issue_progress: {
        Args: { p_issue_id: string }
        Returns: { spread_count: number; contributor_count: number }[]
      }
      publish_candidates: {
        Args: { p_issue_id: string }
        Returns: {
          id: string
          owner_id: string
          owner_name: string
          title: string
          created_at: string
          is_empty: boolean
        }[]
      }
      publish_issue: {
        Args: { p_issue_id: string; p_spread_ids: string[]; p_table_of_contents: Json }
        Returns: string
      }
      acquire_cover_lock: {
        Args: { p_issue_id: string }
        Returns: {
          locked_by: string | null
          locked_by_name: string | null
          locked_at: string | null
        }[]
      }
      release_cover_lock: { Args: { p_issue_id: string }; Returns: undefined }
      save_cover: { Args: { p_issue_id: string; p_design: Json }; Returns: undefined }
      my_storage_bytes: { Args: Record<PropertyKey, never>; Returns: number }
      auto_publish_issue: { Args: { p_issue_id: string }; Returns: boolean }
      publish_due_issues: { Args: Record<PropertyKey, never>; Returns: number }
      delete_my_account: { Args: { p_keep_published?: boolean }; Returns: string[] }
      export_my_data: { Args: Record<PropertyKey, never>; Returns: Json }
      can_discuss_issue: { Args: { p_issue_id: string }; Returns: boolean }
      delete_issue_comment: { Args: { p_comment_id: string }; Returns: undefined }
      mark_issue_discussion_read: { Args: { p_issue_id: string }; Returns: undefined }
      unread_comment_counts: {
        Args: { p_magazine_id: string }
        Returns: { issue_id: string; unread: number }[]
      }
      is_app_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      my_invites_left: { Args: Record<PropertyKey, never>; Returns: number | null }
      signup_invite_is_valid: { Args: { p_code: string }; Returns: boolean }
      create_signup_invite: {
        Args: { p_note?: string; p_max_uses?: number | null; p_expires_at?: string }
        Returns: Database['public']['Tables']['signup_invites']['Row']
      }
      revoke_signup_invite: { Args: { p_invite_id: string }; Returns: undefined }
      request_invite: {
        Args: { p_name: string; p_email: string; p_message?: string }
        Returns: boolean
      }
      approve_invite_request: {
        Args: { p_request_id: string }
        Returns: { code: string; name: string; email: string }[]
      }
      decline_invite_request: { Args: { p_request_id: string }; Returns: undefined }
    }
    Enums: {
      magazine_type: 'group' | 'solo'
      magazine_visibility: 'private' | 'public'
      issue_status: 'draft' | 'published'
      asset_type: 'image' | 'font'
    }
    CompositeTypes: Record<string, never>
  }
}

type PublicSchema = Database['public']

export type Tables<T extends keyof PublicSchema['Tables']> = PublicSchema['Tables'][T]['Row']
export type Views<T extends keyof PublicSchema['Views']> = PublicSchema['Views'][T]['Row']
export type Enums<T extends keyof PublicSchema['Enums']> = PublicSchema['Enums'][T]
