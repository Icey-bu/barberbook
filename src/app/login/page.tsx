import Login from "@/components/Login";
export default async function Page({searchParams}:{searchParams:Promise<{next?:string}>}){return <Login next={(await searchParams).next==="admin"?"/admin":"/dashboard"}/>}
