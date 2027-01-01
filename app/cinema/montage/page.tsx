import Cinema from "@/components/Cinema";
import {montageStudies} from "@/domain/montage-study";

export const metadata={title:"Montage Study — Photographia Mortalis",description:"Three cinematic edits of one photographic sequence, with the same original NOIR narration and one shared timeline."};
export default function MontagePage(){return <Cinema project={montageStudies[1].project} studies={montageStudies}/>;}
