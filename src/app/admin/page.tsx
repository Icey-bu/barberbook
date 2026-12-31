import Admin from "@/components/Admin";
import {isDemo} from "@/lib/server";
export default function Page(){return <Admin demo={isDemo()}/>}
