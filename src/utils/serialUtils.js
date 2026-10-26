/**
 * Generates a random 9-character alphanumeric serial number.
 * Uses the photographer's userId and/or deviceUuid to generate a unique 3-character prefix.
 * This partitions the namespace, preventing collisions between different tablets offline.
 */
export const generateSerialNumber = (userId, deviceUuid) => {
    // Unambiguous Base34 charset (excludes 'O' and 'I' to avoid confusion with '0' and '1')
    const chars = '0123456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    let prefix = '';

    const seedStr = [userId, deviceUuid].filter(Boolean).join('_');

    if (seedStr) {
        let hash1 = 0;
        let hash2 = 0;
        let hash3 = 0;
        for (let i = 0; i < seedStr.length; i++) {
            const code = seedStr.charCodeAt(i);
            hash1 = (hash1 * 31 + code) % chars.length;
            hash2 = (hash2 * 17 + code + i) % chars.length;
            hash3 = (hash3 * 13 + code + i * 2) % chars.length;
        }
        prefix = chars.charAt(hash1) + chars.charAt(hash2) + chars.charAt(hash3);
    } else {
        // Fallback: 3 random chars if no seed is available
        for (let i = 0; i < 3; i++) {
            prefix += chars.charAt(Math.floor(Math.random() * chars.length));
        }
    }

    let randomPart = '';
    for (let i = 0; i < 6; i++) {
        randomPart += chars.charAt(Math.floor(Math.random() * chars.length));
    }

    return prefix + randomPart;
};
