// // src/app/api/sales/deals/route.js
// export const dynamic = 'force-dynamic';
// export const revalidate = 0;

// import { NextResponse } from 'next/server';
// import { cookies } from 'next/headers';
// import { db } from '../../../../db';
// import { medicalShops, places, areas, visits } from '../../../../db/schema';
// import { eq, and, gte, lte, desc } from 'drizzle-orm';

// export async function GET(request) {
//   try {
//     const { searchParams } = new URL(request.url);
//     const areaName = searchParams.get('area');

//     // 1. Identify the Agent
//     const cookieStore = await cookies();
//     const agentId = cookieStore.get('employeeId')?.value || '';

//     if (!agentId || !areaName) {
//       return NextResponse.json([]);
//     }

//     // 2. Set strict boundaries for TODAY (IST)
//     const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
//     const startOfDay = new Date(`${todayStr}T00:00:00+05:30`);
//     const endOfDay = new Date(`${todayStr}T23:59:59.999+05:30`);

//     // 3. Fetch all shops in the selected Area
//     const shops = await db.select({
//       id: medicalShops.id,
//       name: medicalShops.name,
//       address: medicalShops.address,
//       areaName: areas.name,
//     })
//     .from(medicalShops)
//     .innerJoin(places, eq(medicalShops.placeId, places.id))
//     .innerJoin(areas, eq(places.areaId, areas.id))
//     .where(eq(areas.name, areaName));

//     // 4. Fetch all of this agent's VISITS for TODAY
//     const todaysVisits = await db.select()
//     .from(visits)
//     .where(
//       and(
//         eq(visits.agentId, agentId),
//         gte(visits.createdAt, startOfDay),
//         lte(visits.createdAt, endOfDay)
//       )
//     )
//     .orderBy(desc(visits.createdAt)); // Get the most recent visit first

//     // 5. Merge the Shops with the Visit Data!
//     const routeData = shops.map(shop => {
//       // Did the agent visit this shop today?
//       const visit = todaysVisits.find(v => v.medicalShopId === shop.id);
      
//       if (visit) {
//         return {
//           ...shop,
//           status: 'COMPLETED',
//           orderAmount: Number(visit.orderAmount) || 0,
//           collectionAmount: Number(visit.collectionAmount) || 0,
//           paymentMethod: visit.paymentMethod || 'Unknown',
//           time: new Date(visit.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
//         };
//       }

//       // If no visit today, it's pending
//       return {
//         ...shop,
//         status: 'PENDING',
//         orderAmount: 0,
//         collectionAmount: 0,
//         paymentMethod: null,
//         time: null
//       };
//     });

//     return NextResponse.json(routeData);

//   } catch (error) {
//     console.error("Deals API Error:", error);
//     return NextResponse.json({ error: 'Failed to fetch deals' }, { status: 500 });
//   }
// }


// export const dynamic = 'force-dynamic';
// export const revalidate = 0;

// import { NextResponse } from 'next/server';
// import { db } from '../../../../db';
// import { visits, medicalShops } from '../../../../db/schema';
// import { eq, and, desc, sql } from 'drizzle-orm';

// export async function GET(request) {
//   try {
//     const { searchParams } = new URL(request.url);
//     const agentId = searchParams.get('agentId');
//     const dateParam = searchParams.get('date');

//     if (!agentId || !dateParam) {
//       return NextResponse.json({ error: 'Missing agentId or date' }, { status: 400 });
//     }

//     // Fetch visits strictly for THIS agent on THIS date (Using Indian Standard Time)
//     const dailyVisits = await db.select({
//       visit: visits,
//       shop: medicalShops
//     })
//     .from(visits)
//     .leftJoin(medicalShops, eq(visits.medicalShopId, medicalShops.id))
//     .where(
//       and(
//         eq(visits.agentId, agentId),
//         sql`(DATE(${visits.createdAt} AT TIME ZONE 'Asia/Kolkata') = ${dateParam}::date OR DATE(${visits.createdAt}) = ${dateParam}::date)`
//       )
//     )
//     .orderBy(desc(visits.createdAt));

//     // Format the data so the frontend can read it easily
//     const formattedDeals = dailyVisits.map(row => {
//       const v = row.visit;
//       const s = row.shop;
      
//       let formattedTime = 'Unknown Time';
//       if (v.createdAt) {
//         const d = new Date(v.createdAt);
//         formattedTime = d.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });
//       }

//       return {
//         id: v.id,
//         shopId: s?.id,
//         name: s?.name || 'Unknown Shop',
//         address: s?.address || 'No Address',
//         orderAmount: Number(v.orderAmount) || 0,
//         collectionAmount: Number(v.collectionAmount) || 0,
//         paymentMethod: v.paymentMethod || 'Cash',
//         time: formattedTime,
//         status: 'COMPLETED' // All entries in the visits table are completed deals!
//       };
//     });

//     return NextResponse.json(formattedDeals);
//   } catch (error) {
//     console.error('Deals API Error:', error);
//     return NextResponse.json({ error: 'Failed to fetch deals' }, { status: 500 });
//   }
// }



export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { NextResponse } from 'next/server';
import { db } from '../../../../db';
import { visits, medicalShops } from '../../../../db/schema';
import { eq, and, desc, sql } from 'drizzle-orm';
import { getCurrentUser } from '../../../../lib/auth';

export async function GET(request) {
  try {
    // 1. Identify employee from authenticated session
    const currentUser = await getCurrentUser();

    if (!currentUser) {
      return NextResponse.json(
        { error: 'Session expired. Please log in again.' },
        {
          status: 401,
          headers: { 'Cache-Control': 'private, no-store' }
        }
      );
    }

    const agentId = String(currentUser.employeeId || '').trim();

    if (!agentId) {
      return NextResponse.json(
        { error: 'Employee ID is missing from your account.' },
        { status: 403 }
      );
    }

    // 2. Read and validate selected date
    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get('date');

    if (!dateParam || !/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      return NextResponse.json(
        { error: 'A valid date is required (YYYY-MM-DD).' },
        { status: 400 }
      );
    }

    const [year, month, day] = dateParam.split('-').map(Number);
    const checkDate = new Date(Date.UTC(year, month - 1, day));

    if (
      checkDate.getUTCFullYear() !== year ||
      checkDate.getUTCMonth() !== month - 1 ||
      checkDate.getUTCDate() !== day
    ) {
      return NextResponse.json(
        { error: 'Invalid calendar date.' },
        { status: 400 }
      );
    }

    // 3. Fetch visits for the authenticated employee and selected IST date
    // Uses the same UTC-to-IST conversion as the visits API.
    const dailyVisits = await db
      .select({
        visit: visits,
        shop: medicalShops
      })
      .from(visits)
      .leftJoin(
        medicalShops,
        eq(visits.medicalShopId, medicalShops.id)
      )
      .where(
        and(
          eq(visits.agentId, agentId),
          sql`
            DATE(
              ${visits.createdAt}
              AT TIME ZONE 'UTC'
              AT TIME ZONE 'Asia/Kolkata'
            ) = ${dateParam}::date
          `
        )
      )
      .orderBy(desc(visits.createdAt));

    // 4. Format deals for the frontend
    const formattedDeals = dailyVisits.map((row) => {
      const v = row.visit;
      const s = row.shop;

      let formattedTime = 'Unknown Time';

      if (v.createdAt) {
        const d = new Date(v.createdAt);

        if (!isNaN(d.getTime())) {
          formattedTime = d.toLocaleTimeString('en-IN', {
            timeZone: 'Asia/Kolkata',
            hour: '2-digit',
            minute: '2-digit'
          });
        }
      }

      return {
        id: v.id,
        shopId: s?.id ?? v.medicalShopId,
        name: s?.name || 'Unknown Shop',
        address: s?.address || 'No Address',
        orderAmount: Number(v.orderAmount) || 0,
        collectionAmount: Number(v.collectionAmount) || 0,
        paymentMethod: v.paymentMethod || 'Cash',
        time: formattedTime,
        status: 'COMPLETED'
      };
    });

    return NextResponse.json(formattedDeals, {
      headers: {
        'Cache-Control': 'private, no-store, max-age=0'
      }
    });

  } catch (error) {
    console.error('Deals API Error:', error);

    return NextResponse.json(
      { error: 'Failed to fetch deals.' },
      {
        status: 500,
        headers: { 'Cache-Control': 'no-store' }
      }
    );
  }
}
