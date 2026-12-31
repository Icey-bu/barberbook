import Booking from "@/components/Booking";
export default async function BookingPage({params}:{params:Promise<{slug:string}>}){return <Booking slug={(await params).slug}/>}
