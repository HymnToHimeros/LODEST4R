import genshin from "./genshin";
import histories from "./history";
import genshinPlan from "./plan";
import diaries from "./diary";
import redeemers from "./redeem";
import starRail from "./star-rail";
import zenless from "./zenless";

export default [...genshin, genshinPlan, ...starRail, ...zenless, ...diaries, ...redeemers, ...histories];
