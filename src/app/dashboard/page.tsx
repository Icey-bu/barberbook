import Dashboard from "@/components/Dashboard";
import {isDemo} from "@/lib/server";
export default function Page(){return <Dashboard demo={isDemo()}/>}
