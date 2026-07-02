import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import prisma from '../config/prisma';
import { generateCustomId } from '../utils/idGenerator';

import { createNotification } from './notificationController';

// Helper to map DB Donor to Frontend Donor (with nested locationDetails)
const mapDonorToFrontend = (donor: any) => {
    return {
        ...donor,
        locationDetails: {
            region: donor.region,
            city: donor.city,
            subCity: donor.subCity,
            woreda: donor.woreda,
            kebele: donor.kebele,
            street: donor.street,
            homeNumber: donor.homeNumber,
            latitude: donor.latitude,
            longitude: donor.longitude
        }
    };
};

const generateLotteryId = () => {
    const randomNum = Math.floor(100000 + Math.random() * 900000);
    return `LOT-${randomNum}`;
};

export const registerDonor = async (req: Request, res: Response): Promise<void> => {
    try {
        const data = req.body;
        console.log('Received Register Donor Request:', { ...data, profilePicture: data.profilePicture ? 'Base64 String' : 'undefined' });

        // Helper to sanitize input
        const sanitize = (val: any) => {
            if (val === '') return undefined;
            if (val === 'null') return undefined;
            if (val === 'undefined') return undefined;
            return val;
        };

        const locationDetails = data.locationDetails || {};

        // Explicitly WHITELIST fields to prevent "Unknown argument" errors
        const donorData = {
            fullName: data.fullName,
            email: data.email,

            phone: data.phone,
            bloodType: data.bloodType,

            // Dates & Numbers
            birthDate: validDate(data.birthDate),
            donationAppointmentDate: validDate(data.donationAppointmentDate),
            age: validInt(data.age),
            weight: (data.weight !== undefined && data.weight !== null && data.weight !== '') ? String(data.weight) : undefined,

            // Location (Flattened)
            region: sanitize(locationDetails.region || data.region),
            city: sanitize(locationDetails.city || data.city),
            subCity: sanitize(locationDetails.subCity || data.subCity),
            woreda: sanitize(locationDetails.woreda || data.woreda),
            kebele: sanitize(locationDetails.kebele || data.kebele),
            street: sanitize(locationDetails.street || data.street),
            homeNumber: sanitize(locationDetails.homeNumber || data.homeNumber),
            location: locationDetails.city || data.location ? `${locationDetails.city || ''}, ${locationDetails.region || ''}` : sanitize(data.location),

            // GPS
            latitude: validFloat(locationDetails.latitude ?? data.latitude),
            longitude: validFloat(locationDetails.longitude ?? data.longitude),

            // Optional Fields
            gender: sanitize(data.gender),
            medicalCondition: sanitize(data.medicalCondition),
            hasDisability: data.hasDisability !== undefined && data.hasDisability !== null ? String(data.hasDisability) : undefined,
            disabilityType: sanitize(data.disabilityType),

            maritalStatus: (data.maritalStatus !== undefined && data.maritalStatus !== null && data.maritalStatus !== '') ? String(data.maritalStatus) : undefined,

            fanNumber: sanitize(data.fanNumber),
            username: sanitize(data.username),
            password: sanitize(data.password),

            appointmentRegion: sanitize(data.appointmentRegion),
            appointmentPlace: sanitize(data.appointmentPlace),
            appointmentTime: sanitize(data.appointmentTime),

            profilePicture: sanitize(data.profilePicture),

            lotteryId: data.lotteryId || generateLotteryId(),
            idCardFront: sanitize(data.idCardFront),
            idCardBack: sanitize(data.idCardBack),
            status: 'Pending',
            totalDonations: 0,
            impactScore: 0,
        };

        // Hash Password
        if (donorData.password) {
            const salt = await bcrypt.genSalt(10);
            donorData.password = await bcrypt.hash(donorData.password, salt);
        }

        // Generate Custom ID
        const customId = await generateCustomId('donor', 'D');

        console.log('Donor Data to Create (Whitelisted):', JSON.stringify(donorData, null, 2));

        const donor = await prisma.donor.create({
            data: {
                ...donorData,
                id: customId
            },
        });

        // NOTIFICATION LOGIC
        try {
            const superAdmin = await prisma.admin.findFirst({
                where: { role: 'super_admin' }
            });

            if (superAdmin) {
                let notifMessage = `New Donor Registered: ${donor.fullName} (Pending Approval)`;
                let notifType = 'DONOR_REGISTER';

                // Check if Staff registered this
                if (req.headers.authorization) {
                    const token = req.headers.authorization.split(' ')[1];
                    const staffId = token.replace('mock-jwt-token-', '');

                    // Try to find staff
                    const staff = await prisma.staff.findUnique({ where: { id: staffId } });
                    if (staff) {
                        notifMessage = `Staff ${staff.fullName} registered new Donor: ${donor.fullName}`;
                        notifType = 'STAFF_ADD_DONOR'; // New type to track staff actions
                    }
                }

                await prisma.notification.create({
                    data: {
                        type: notifType,
                        message: notifMessage,
                        isRead: false,
                        forRole: 'super_admin',
                        relatedId: donor.id
                    }
                });
            }
        } catch (notifError) {
            console.error('Failed to create notification for new donor:', notifError);
        }

        // Admin Activity Log (If registered by Admin/Staff)
        if (req.headers.authorization) {
            try {
                const token = req.headers.authorization.split(' ')[1];
                if (token) {
                    const adminId = token.replace('mock-jwt-token-', '');
                    // Basic check - in real app, decode token
                    let admin = await prisma.admin.findUnique({ where: { id: adminId } });
                    // Fallback
                    if (!admin && (adminId === 'admin' || adminId === 'temp-admin')) {
                        admin = await prisma.admin.findUnique({ where: { id: 'SA0000001' } });
                    }

                    if (admin) {
                        await prisma.adminActivityLog.create({
                            data: {
                                adminId: admin.id,
                                actionType: 'CREATE_DONOR',
                                targetId: donor.id,
                                targetName: donor.fullName,
                                details: 'New Donor Registration'
                            }
                        });
                    }
                }
            } catch (logEx) {
                console.error("Log error", logEx);
            }
        }


        res.status(201).json(mapDonorToFrontend(donor));
    } catch (error: any) {
        console.error('Register Donor Error:', error);
        if (error.code === 'P2002') {
            // Unique constraint failed
            const target = error.meta?.target;
            res.status(409).json({ message: `A user with this ${target ? (Array.isArray(target) ? target.join(', ') : target) : 'information'} already exists.` });
            return;
        }
        // Improve default error message
        const message = error.message || 'Internal server error';
        res.status(500).json({ message: message });
    }
};

export const getDonors = async (req: Request, res: Response): Promise<void> => {
    try {
        const donors = await prisma.donor.findMany({
            orderBy: {
                fullName: 'asc'
            }
        });

        const mappedDonors = donors.map(mapDonorToFrontend);
        res.json(mappedDonors);
    } catch (error) {
        console.error("Get Donors Error", error);
        res.status(500).json({ message: 'Failed to fetch donors' });
    }
};

export const getDonorById = async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params;
    try {
        const donor = await prisma.donor.findUnique({
            where: { id }
        });
        if (!donor) {
            res.status(404).json({ message: 'Donor not found' });
            return;
        }
        res.json(mapDonorToFrontend(donor));
    } catch (error) {
        res.status(500).json({ message: 'Error fetching donor' });
    }
};

// Helper functions for consistent parsing
const validDate = (d: any) => {
    if (!d) return undefined;
    const date = new Date(d);
    return isNaN(date.getTime()) ? undefined : date;
};

const validInt = (d: any) => {
    if (d === undefined || d === null || d === '') return undefined;
    const i = parseInt(d, 10);
    return isNaN(i) ? undefined : i;
};

const validFloat = (d: any) => {
    if (d === undefined || d === null || d === '') return undefined;
    const f = parseFloat(d);
    return isNaN(f) ? undefined : f;
};

export const updateDonor = async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params;
    const data = req.body;

    const sanitize = (val: any) => (val === '' || val === 'null' || val === 'undefined') ? undefined : val;
    const locationDetails = data.locationDetails || {};

    const updates: any = {
        fullName: data.fullName, // Required by schema if created, but update can skip if not present in payload logic below (but we whitelist)
        email: data.email,
        phone: data.phone,
        bloodType: data.bloodType,

        age: validInt(data.age),
        // Explicitly handle weight and maritalStatus to ensure they are passed if present
        weight: (data.weight !== undefined && data.weight !== null && data.weight !== '') ? String(data.weight) : undefined,
        gender: sanitize(data.gender),
        maritalStatus: (data.maritalStatus !== undefined && data.maritalStatus !== null && data.maritalStatus !== '') ? String(data.maritalStatus) : undefined,
        fanNumber: sanitize(data.fanNumber),

        idCardFront: sanitize(data.idCardFront),
        idCardBack: sanitize(data.idCardBack),

        medicalCondition: sanitize(data.medicalCondition),
        hasDisability: data.hasDisability !== undefined && data.hasDisability !== null ? String(data.hasDisability) : undefined,
        disabilityType: sanitize(data.disabilityType),

        region: sanitize(locationDetails.region || data.region),
        city: sanitize(locationDetails.city || data.city),
        subCity: sanitize(locationDetails.subCity || data.subCity),
        woreda: sanitize(locationDetails.woreda || data.woreda),
        kebele: sanitize(locationDetails.kebele || data.kebele),
        street: sanitize(locationDetails.street || data.street),
        homeNumber: sanitize(locationDetails.homeNumber || data.homeNumber),
        location: sanitize(data.location),

        latitude: validFloat(locationDetails.latitude ?? data.latitude),
        longitude: validFloat(locationDetails.longitude ?? data.longitude),

        birthDate: validDate(data.birthDate),
        donationAppointmentDate: validDate(data.donationAppointmentDate),
        lastDonation: validDate(data.lastDonation),
        totalDonations: validInt(data.totalDonations),
        impactScore: validInt(data.impactScore),

        appointmentRegion: sanitize(data.appointmentRegion),
        appointmentPlace: sanitize(data.appointmentPlace),
        appointmentTime: sanitize(data.appointmentTime),

        username: sanitize(data.username),
        profilePicture: sanitize(data.profilePicture),
        status: sanitize(data.status),
        rejectionReason: sanitize(data.rejectionReason),
    };

    // Remove undefined keys
    Object.keys(updates).forEach(key => {
        if (updates[key] === undefined) delete updates[key];
    });

    // Debug Logging
    console.log(`[UpdateDonor] ID: ${id}`);
    console.log(`[UpdateDonor] Payload:`, JSON.stringify(data, null, 2));
    console.log(`[UpdateDonor] Generated Updates:`, JSON.stringify(updates, null, 2));

    try {
        const updatedDonor = await prisma.donor.update({
            where: { id },
            data: updates
        });
        console.log(`[UpdateDonor] Success. Updated:`, JSON.stringify(updatedDonor, null, 2));

        // Password Change Logic
        if (data.newPassword && data.currentPassword) {
            // Self-Service Change: Verify current password
            const currentDonor = await prisma.donor.findUnique({ where: { id } });
            if (!currentDonor || !currentDonor.password) {
                res.status(400).json({ message: 'Donor not found or password not set' });
                return;
            }

            const isMatch = await bcrypt.compare(data.currentPassword, currentDonor.password);
            if (!isMatch) {
                res.status(400).json({ message: 'Incorrect current password' });
                return;
            }

            const salt = await bcrypt.genSalt(10);
            const hashedPassword = await bcrypt.hash(data.newPassword, salt);
            await prisma.donor.update({
                where: { id },
                data: { password: hashedPassword }
            });
        } else if (data.password) {
            // Admin Override or Direct Update (if no currentPassword enforcement required)
            const salt = await bcrypt.genSalt(10);
            const hashedPassword = await bcrypt.hash(data.password, salt);
            await prisma.donor.update({
                where: { id },
                data: { password: hashedPassword }
            });
        }

        // Admin Activity Logging (Simplified for robustness)
        if (req.headers.authorization) {
            try {
                const token = req.headers.authorization.split(' ')[1];
                if (token && (data.status === 'Active' || data.status === 'Rejected')) {
                    const adminId = token.replace('mock-jwt-token-', '');
                    // We skip the complex lookup here to limit potential errors, or keep it if trusted
                    // Keeping it minimal:
                    let admin = await prisma.admin.findUnique({ where: { id: adminId } });
                    // Fallback for demo
                    if (!admin && (adminId === 'admin' || adminId === 'temp-admin')) {
                        admin = await prisma.admin.findUnique({ where: { id: 'SA0000001' } });
                    }

                    if (admin) {
                        const actionType = data.status === 'Active' ? 'APPROVE_DONOR' : 'REJECT_DONOR';
                        await prisma.adminActivityLog.create({
                            data: {
                                adminId: admin.id,
                                actionType: actionType,
                                targetId: id,
                                targetName: updates.fullName || 'Unknown',
                                details: data.status === 'Rejected' ? data.rejectionReason : 'Approved'
                            }
                        });

                        // Notification
                        await createNotification(
                            `Admin ${admin.fullName} ${data.status === 'Active' ? 'approved' : 'rejected'} donor ${updates.fullName || 'Unknown'}`,
                            actionType,
                            id
                        );
                    }
                }
                // Check for Staff Update
                else if (token && !data.status) { // If status didn't change (likely edit details)
                    const staffId = token.replace('mock-jwt-token-', '');
                    const staff = await prisma.staff.findUnique({ where: { id: staffId } });
                    if (staff) {
                        await createNotification(
                            `Staff ${staff.fullName} updated details for Donor: ${updates.fullName || 'Unknown'}`,
                            'STAFF_EDIT_DONOR',
                            id
                        );
                    }
                }
            } catch (logEx) {
                console.error("Log Error (Non-fatal):", logEx);
            }
        }

        const finalDonor = await prisma.donor.findUnique({ where: { id } });
        res.json(mapDonorToFrontend(finalDonor));
    } catch (error: any) {
        console.error("Update Donor Error:", error);
        if (error.code === 'P2025') {
            res.status(404).json({ message: 'Donor not found (P2025)' });
            return;
        }
        if (error.code === 'P2002') {
            res.status(409).json({ message: 'Email, Phone, or Username already exists' });
            return;
        }
        const errorMessage = error.message?.length > 200 ? error.message.substring(0, 200) + '...' : error.message;
        res.status(500).json({ message: 'Failed to update donor: ' + errorMessage });
    }
};


export const deleteDonor = async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params;
    try {
        // Cascade delete related records (Donations) manually since schema doesn't cascade
        await prisma.donation.deleteMany({ where: { donorId: id } });

        await prisma.donor.delete({ where: { id } });

        // Notification for Staff Delete
        if (req.headers.authorization) {
            const token = req.headers.authorization.split(' ')[1];
            const staffId = token.replace('mock-jwt-token-', '');
            const staff = await prisma.staff.findUnique({ where: { id: staffId } });
            if (staff) {
                await createNotification(
                    `Staff ${staff.fullName} deleted Donor record`,
                    'STAFF_DELETE_DONOR',
                    null // Deleted, so no ID to link
                );
            }
        }
        res.json({ message: 'Donor deleted' });
    } catch (error: any) {
        console.error("Delete Donor Error:", error);
        res.status(500).json({ message: 'Delete failed: ' + error.message });
    }
};

export const notifyDonor = async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params;
    const { type } = req.body;

    try {
        const donor = await prisma.donor.findUnique({ where: { id } });
        if (!donor) {
            res.status(404).json({ message: 'Donor not found' });
            return;
        }

        if (type === 'appointment_reminder') {
            if (!donor.donationAppointmentDate || !donor.appointmentTime) {
                res.status(400).json({ message: 'Donor has no appointment scheduled' });
                return;
            }

            const dateStr = new Date(donor.donationAppointmentDate).toLocaleDateString();
            const timeStr = donor.appointmentTime;

            // Construct the custom message
            // "ሰላም ጤና ይስጥልን ውድ ደም ለጋሽ፣ ደም መለገሻ ቀንዎ " " እና ሰዓትዎ " " ስለሆነ በዚህ ቀን መጠው ደም እንዲለግሱ ስንል በአክብሮት እንጠይቃለን ፡፡
            // Hello, dear blood donor, your blood donation day is " " and your time is " ", so we respectfully request you to donate blood on this day."

            const message = `ሰላም ጤና ይስጥልን ውድ ደም ለጋሽ፣ ደም መለገሻ ቀንዎ ${dateStr} እና ሰዓትዎ ${timeStr} ስለሆነ በዚህ ቀን መጠው ደም እንዲለግሱ ስንል በአክብሮት እንጠይቃለን ፡፡\nHello, dear blood donor, your blood donation day is ${dateStr} and your time is ${timeStr}, so we respectfully request you to donate blood on this day.`;

            // Import dynamically to avoid circular dependencies if any, though likely safe
            const { sendSMS } = await import('../utils/smsService');
            const result = await sendSMS(donor.phone, message);

            if (result.method === 'MOCK') {
                res.status(200).json({ message: 'SMS Simulated (Check Server Console)', isMock: true });
                return;
            }

            if (!result.success) {
                res.status(500).json({ message: `Failed to send SMS: ${result.error}` });
                return;
            }

            res.json({ message: 'SMS Notification Sent Successfully', isMock: false });
            return;
        }

        res.status(400).json({ message: 'Invalid notification type' });

    } catch (error) {
        console.error('Notify Donor Error:', error);
        res.status(500).json({ message: 'Failed to notify donor' });
    }
};
export const removeAppointment = async (req: Request, res: Response): Promise<void> => {
    const { donorId } = req.body;

    try {
        await prisma.donor.update({
            where: { id: donorId },
            data: {
                donationAppointmentDate: null,
                appointmentTime: null,
                appointmentPlace: null,
                appointmentRegion: null,
            }
        });

        // Notification for Staff Remove Appt
        if (req.headers.authorization) {
            const token = req.headers.authorization.split(' ')[1];
            const staffId = token.replace('mock-jwt-token-', '');
            const staff = await prisma.staff.findUnique({ where: { id: staffId } });
            if (staff) {
                await createNotification(
                    `Staff ${staff.fullName} removed appointment for Donor ${donorId}`,
                    'STAFF_REMOVE_APPT',
                    donorId
                );
            }
        }

        res.json({ status: 'Removed' });
    } catch (error: any) {
        console.error("Remove Appointment Error", error);
        res.status(500).json({ message: error.message || 'Failed to remove appointment' });
    }
};

export const drawLotteryWinner = async (req: Request, res: Response): Promise<void> => {
    try {
        const { tier } = req.body; // Expect 'Bronze', 'Silver', 'Gold', 'Platinum'
        console.log(`[Lottery] Starting draw for tier: ${tier}`);

        let minDonations = 5; // Default to Gold
        switch (tier) {
            case 'Bronze': minDonations = 1; break;
            case 'Silver': minDonations = 3; break;
            case 'Gold': minDonations = 5; break;
            case 'Platinum': minDonations = 10; break;
            default:
                // If specific number passed or unknown, default to Gold or handle error
                if (typeof tier === 'number') {
                    minDonations = tier;
                }
                break;
        }

        // 1. Find eligible donors
        const eligibleDonors = await prisma.donor.findMany({
            where: {
                totalDonations: {
                    gte: minDonations
                },
                status: 'Active' // Ensure they are active
            }
        });

        console.log(`[Lottery] Found ${eligibleDonors.length} eligible donors for tier ${tier} (Min: ${minDonations}).`);

        if (eligibleDonors.length === 0) {
            res.status(404).json({ message: `No eligible donors found for ${tier} tier (Min ${minDonations} donations).` });
            return;
        }

        // 2. Randomly select one
        const randomIndex = Math.floor(Math.random() * eligibleDonors.length);
        const winner = eligibleDonors[randomIndex];

        console.log(`[Lottery] Winner selected: ${winner.fullName} (${winner.id})`);

        // 3. RESET Logic: Set their totalDonations to 0
        await prisma.donor.update({
            where: { id: winner.id },
            data: {
                totalDonations: 0,
                impactScore: 0 // Resetting score as well to be consistent
            }
        });

        console.log(`[Lottery] Winner points reset to 0.`);

        // 4. Log the activity
        if (req.headers.authorization) {
            const token = req.headers.authorization.split(' ')[1];
            const adminId = token.replace('mock-jwt-token-', '');
            // Ideally find the admin, for now using a safe fallback or just logging
            const admin = await prisma.admin.findFirst({ where: { id: adminId } }) || await prisma.admin.findFirst();

            if (admin) {
                await prisma.adminActivityLog.create({
                    data: {
                        adminId: admin.id,
                        actionType: 'LOTTERY_DRAW',
                        targetId: winner.id,
                        targetName: winner.fullName,
                        details: `Winner selected for ${tier || 'Gold'} Tier`
                    }
                });
            }
        }

        // 5. Return winner details
        res.json({
            message: `Lottery Draw Successful for ${tier || 'Gold'} Tier`,
            winner: mapDonorToFrontend(winner)
        });

    } catch (error: any) {
        console.error('[Lottery] Draw failed:', error);
        res.status(500).json({ message: 'Lottery draw failed: ' + error.message });
    }
};
