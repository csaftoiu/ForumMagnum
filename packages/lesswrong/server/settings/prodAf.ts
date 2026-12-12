// OSAI Defenders: the Alignment Forum variant is unused here; it mirrors our
// LessWrong settings so LessWrong/AF third-party keys are not shipped to browsers.
import { prodLw } from "./prodLw";

export const prodAf = { ...prodLw, forumType: "AlignmentForum" };
