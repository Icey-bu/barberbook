import Admin from "@/components/Admin";
import {isDemo} from "@/lib/server";
export const dynamic="force-dynamic";
export default function Page(){
  return <Admin demo={isDemo()} configuredOrigin={process.env.BARBERBOOK_APP_ORIGIN||null} allowLocal={process.env.NODE_ENV==="development"}/>;
}
