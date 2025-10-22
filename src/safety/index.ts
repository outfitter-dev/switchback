/**
 * Safety mechanisms for protecting repository state during agent operations
 *
 * @module safety
 */

export {
  createWorktree,
  cleanupWorktree,
  withEphemeralWorktree,
  WorktreeError,
  type WorktreeContext,
  type CreateWorktreeOptions,
} from './worktree';

export {
  generatePatch,
  savePatchForReview,
  createPatchReview,
  getChangedFiles,
  PatchError,
  type PatchResult,
  type GeneratePatchOptions,
  type SavePatchOptions,
} from './patch';
