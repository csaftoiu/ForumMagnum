import React from 'react';
import { getVotingSystemByName } from '../../lib/voting/getVotingSystem';
import PostsVoteDefault from "./PostsVoteDefault";
import { postBottomVotingComponents } from '@/lib/voting/votingSystemComponents';
import type { VotingSystemName } from '@/lib/voting/votingSystemNames';

export const getPostBottomVoteComponent = (votingSystemName: VotingSystemName) =>
  postBottomVotingComponents[votingSystemName]?.() ?? null;

const PostsVote = ({post, useHorizontalLayout, isFooter, endSeal}: {
  post: PostsWithVotes,
  /** if true, display the vote arrows to the left & right of the score */
  useHorizontalLayout?: boolean,
  /** if true, this vote is in the footer underneath the post */
  isFooter?: boolean,
  endSeal?: boolean,
}) => {
  const votingSystemName = (post.votingSystem || "default") as VotingSystemName;
  const votingSystem = getVotingSystemByName(votingSystemName);
  const Component = getPostBottomVoteComponent(votingSystemName);
  return Component
    ? (
      <Component
        document={post}
        votingSystem={votingSystem}
        isFooter={isFooter}
      />
    )
    : (
      <PostsVoteDefault
        post={post}
        useHorizontalLayout={useHorizontalLayout}
        endSeal={endSeal}
        votingSystem={votingSystem}
        isFooter={isFooter}
      />
    );
}

export default PostsVote;
