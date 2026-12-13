import React from 'react';
import { useCurrentUserId } from '../common/withUser';
import { useTracking } from '../../lib/analyticsEvents';
import type { VoteArrowIconProps } from '../votes/VoteArrowIcon';
import { goToOsaiSignIn } from "@/lib/auth/osaiAccountLinks";
import { VoteButtonAnimation } from "./VoteButton";

const AxisVoteButton = <T extends VoteableTypeClient>({VoteIconComponent, vote, document, axis, upOrDown, color, orientation, enabled, collectionName}: {
  VoteIconComponent: React.ComponentType<VoteArrowIconProps>,
  vote: (props: {document: T, voteType: string|null, extendedVote?: any}) => void,
  document: T,
  axis: string,
  upOrDown: "Upvote"|"Downvote",
  color: "error"|"primary"|"secondary",
  orientation: "up"|"down"|"left"|"right",
  enabled: boolean,
  collectionName: CollectionNameString,
}) => {
  const currentUserId = useCurrentUserId();

  const { captureEvent } = useTracking();

  const wrappedVote = (strength: "big"|"small"|"neutral") => {
    if(!currentUserId){
      goToOsaiSignIn();
    } else {
      vote({
        document,
        voteType: document.currentUserVote || 'neutral',
        extendedVote: {
          ...document.currentUserExtendedVote,
          [axis]: (strength==="neutral") ? "neutral" : (strength+upOrDown),
        },
      });
      
      // Track axis votes (like agreement votes)
      captureEvent("axisVote", {
        axis,
        ...(collectionName && { collectionName }),
      });
    }
  };
  
  const currentVoteOnAxis = document.currentUserExtendedVote?.[axis] || "neutral";
  const currentStrength = (currentVoteOnAxis === "small"+upOrDown) ? "small" : (currentVoteOnAxis === "big"+upOrDown) ? "big" : "neutral";
  
  return <VoteButtonAnimation
    vote={wrappedVote}
    currentStrength={currentStrength}
  >
    {animation => <VoteIconComponent
      color={color}
      orientation={orientation}
      animation={animation}
      alwaysColored={false}
    />}
  </VoteButtonAnimation>;
}

export default AxisVoteButton;


