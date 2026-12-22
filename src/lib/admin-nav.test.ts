import { describe, expect, it } from 'vitest';

import {
    ADMIN_CHECK_KEY,
    ADMIN_HINT_KEY,
    adminLinkStep,
    cachedCheck,
    initialAdminLink,
    rememberAdmin,
    saveCheck,
    type StorageLike,
} from './admin-nav';

function memory(initial: Record<string, string> = {}): StorageLike & {
    data: Record<string, string>;
} {
    const data = { ...initial };
    return {
        data,
        getItem: (k) => (k in data ? data[k] : null),
        setItem: (k, v) => void (data[k] = v),
        removeItem: (k) => void delete data[k],
    };
}

const broken: StorageLike = {
    getItem: () => {
        throw new Error('blocked');
    },
    setItem: () => {
        throw new Error('blocked');
    },
    removeItem: () => {
        throw new Error('blocked');
    },
};

describe('initialAdminLink', () => {
    it('does nothing for a visitor who never signed in to /admin', () => {
        expect(
            initialAdminLink({ local: memory(), session: memory() })
        ).toEqual({ look: false, show: false });
    });

    it('does nothing when storage is unavailable', () => {
        expect(initialAdminLink({ local: null, session: null })).toEqual({
            look: false,
            show: false,
        });
        expect(initialAdminLink({ local: broken, session: broken })).toEqual({
            look: false,
            show: false,
        });
    });

    it('looks, but stays hidden, with a hint and no verdict yet', () => {
        const local = memory({ [ADMIN_HINT_KEY]: 'jade' });
        expect(initialAdminLink({ local, session: memory() })).toEqual({
            look: true,
            show: false,
        });
    });

    it('shows at once when this session already checked the same uid', () => {
        const local = memory({ [ADMIN_HINT_KEY]: 'jade' });
        const session = memory();
        saveCheck('jade', true, session);
        expect(initialAdminLink({ local, session })).toEqual({
            look: true,
            show: true,
        });
    });

    it('stays hidden when the verdict is for someone else or a no', () => {
        const local = memory({ [ADMIN_HINT_KEY]: 'jade' });
        const other = memory();
        saveCheck('someone', true, other);
        expect(initialAdminLink({ local, session: other }).show).toBe(false);
        const no = memory();
        saveCheck('jade', false, no);
        expect(initialAdminLink({ local, session: no }).show).toBe(false);
    });
});

describe('adminLinkStep', () => {
    it('hides when nobody is signed in', () => {
        expect(adminLinkStep(null, memory())).toBe('hide');
    });

    it('checks admins/<uid> once, then uses the session verdict', () => {
        const session = memory();
        expect(adminLinkStep('jade', session)).toBe('check');
        saveCheck('jade', true, session);
        expect(adminLinkStep('jade', session)).toBe('show');
        saveCheck('jade', false, session);
        expect(adminLinkStep('jade', session)).toBe('hide');
    });

    it('checks again for a different user', () => {
        const session = memory();
        saveCheck('jade', true, session);
        expect(adminLinkStep('someone', session)).toBe('check');
    });
});

describe('cachedCheck', () => {
    it('ignores junk', () => {
        expect(cachedCheck('jade', memory({ [ADMIN_CHECK_KEY]: '{' }))).toBe(
            null
        );
        expect(
            cachedCheck(
                'jade',
                memory({ [ADMIN_CHECK_KEY]: '{"uid":"jade","admin":"yes"}' })
            )
        ).toBe(null);
        expect(cachedCheck('jade', broken)).toBe(null);
    });
});

describe('rememberAdmin', () => {
    it('sets the hint and verdict for an admin, and clears both otherwise', () => {
        const local = memory();
        const session = memory();
        rememberAdmin('jade', { local, session });
        expect(local.data[ADMIN_HINT_KEY]).toBe('jade');
        expect(cachedCheck('jade', session)).toBe(true);
        rememberAdmin(null, { local, session });
        expect(local.data).toEqual({});
        expect(session.data).toEqual({});
    });

    it('survives blocked storage', () => {
        expect(() =>
            rememberAdmin('jade', { local: broken, session: broken })
        ).not.toThrow();
    });
});
