import Cinema from "@/components/Cinema";
import {continuityStudies} from "@/domain/continuity-study";

export const metadata={title:"The Empty Ballroom — Photographia Mortalis",description:"Compare a single negative with separately generated views of the same fictional ballroom. A silent thirty-second photographic continuity study."};
export default function ContinuityPage(){return <Cinema project={continuityStudies[1].project} studies={continuityStudies} continuityStudy/>;}
