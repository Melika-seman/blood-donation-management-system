
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    console.log('--- Resetting Donor Points ---');

    console.log('Restoring Mariam Tesfaye to 8 donations...');
    await prisma.donor.updateMany({
        where: { fullName: { contains: 'Mariam' } },
        data: { totalDonations: 8, impactScore: 92, status: 'Active' }
    });

    console.log('Restoring Samuel Bekele to 5 donations...');
    await prisma.donor.updateMany({
        where: { fullName: { contains: 'Samuel' } },
        data: { totalDonations: 5, impactScore: 74, status: 'Active' }
    });

    console.log('Done.');
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
