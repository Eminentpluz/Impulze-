import { Shell } from "../../../components/ui.tsx";
import { WatchlistsClient } from "../../../components/WatchlistsClient.tsx";
import { WalletWatchlistClient } from "../../../components/WalletWatchlistClient.tsx";
export default function Watchlists(){return <Shell title="Watchlists" sub="Keep token and wallet shortlists for faster investigation."><WatchlistsClient/><WalletWatchlistClient/></Shell>;}
