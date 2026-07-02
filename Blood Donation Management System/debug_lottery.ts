
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    console.log('--- Debugging Lottery Eligibility ---');

    const tiers = [
        { name: 'Bronze', min: 1 },
        { name: 'Silver', min: 3 },
        { name: 'Gold', min: 5 },
        { name: 'Platinum', min: 10 }
    ];

    for (const tier of tiers) {
        const count = await prisma.donor.count({
            where: {
                totalDonations: {
                    gte: tier.min
                },
                status: 'Active'
            }
        });
        console.log(`Tier ${tier.name} (Min ${tier.min}): ${count} eligible donors.`);
    }

    // Also list top 5 donors by donation count
    console.log('\n--- Top 5 Donors ---');
    const topDonors = await prisma.donor.findMany({
        take: 5,
        orderBy: { totalDonations: 'desc' },
        select: { fullName: true, totalDonations: true, status: true }
    });
    console.table(topDonors);
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
