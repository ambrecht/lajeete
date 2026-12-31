import Cinema from "@/components/Cinema";
import {spatialStudyProject} from "@/domain/spatial-study";
export const metadata={title:"The Room Between — Mixed Cinema Study"};
export default function SpatialStudyPage(){return <Cinema project={spatialStudyProject}/>;}
