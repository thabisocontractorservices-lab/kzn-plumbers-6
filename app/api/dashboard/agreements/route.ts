import { requireLeadPlumber } from "@/lib/leads-plumber";
import { agreementHistory } from "@/lib/referral-server";
import { accessFailure } from "@/lib/server-access";

export async function GET(request: Request) {
  try {
    const {plumber,user} = await requireLeadPlumber(request);
    return await agreementHistory(request,{businessId:plumber.id,userId:user.id});
  } catch (error) { return accessFailure(error); }
}
