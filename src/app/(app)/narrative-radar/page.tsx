import {Shell} from "../../../components/ui.tsx";
import XAccountRadar from "../../../components/XAccountRadar";
export const dynamic="force-dynamic";
export default function NarrativeRadar(){return <Shell title="Narrative Radar" sub="Search recent X conversations and inspect real engagement signals with your connected account.">{/* X OAuth and search are handled server-side. */}<XAccountRadar/></Shell>;}
