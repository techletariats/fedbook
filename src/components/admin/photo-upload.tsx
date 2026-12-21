'use client';

// A photo's file name in the profile editor, with an upload button: the file goes to Cloud Storage
// under a new name (the id and a random suffix, so nothing live is replaced) and the name fills
// the field. The photo is public by its address at once, but no page shows it until the profile
// (or its revision) is saved and published. The credit, alt text and license fields beside it are
// still checked by validateProfile() when saving.
import { useId, useState } from 'react';
import Image from 'next/image';
import { Upload } from 'lucide-react';

import { MAX_PHOTO_BYTES } from '@/lib/profile-data';
import { PHOTO_TYPES, storageUrl, uploadName } from '@/lib/photos';
import { useAdmin } from './admin-session';
import { TextField } from './ui';

const ACCEPT = [...new Set(Object.values(PHOTO_TYPES))];

export function PhotoUpload({
    label,
    value,
    onChange,
    prefix,
    profileId,
    noun,
    hint,
    required,
}: {
    label: string;
    value: string;
    onChange: (file: string) => void;
    /** HEADSHOT_PREFIX or MEDIA_PREFIX. */
    prefix: string;
    /** Names the upload: jane-doe-3f9c2a1b.jpg. */
    profileId: string;
    /** For the button: "headshot" or "photo". */
    noun: string;
    hint?: string;
    required?: boolean;
}) {
    const { upload } = useAdmin();
    const inputId = useId();
    const [busy, setBusy] = useState(false);
    const [status, setStatus] = useState<{
        tone: 'ok' | 'error';
        text: string;
    } | null>(null);

    async function choose(file: File | undefined) {
        if (!file) return;
        const type = ACCEPT.includes(file.type) ? file.type : '';
        const name = type ? uploadName(profileId, file) : undefined;
        if (!type || !name)
            return setStatus({
                tone: 'error',
                text: `${file.name} isn’t a JPEG, PNG or WebP photo.`,
            });
        if (file.size > MAX_PHOTO_BYTES)
            return setStatus({
                tone: 'error',
                text: `${file.name} is ${Math.round(file.size / 1000)} KB. Resize it to ${MAX_PHOTO_BYTES / 1000} KB or less first.`,
            });
        setBusy(true);
        setStatus(null);
        try {
            await upload(prefix + name, file, type);
            onChange(name);
            setStatus({
                tone: 'ok',
                text: `Uploaded as ${name}. Save the profile to use it.`,
            });
        } catch (e) {
            setStatus({
                tone: 'error',
                text: `The upload failed: ${(e as Error).message}`,
            });
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="flex min-w-0 flex-col gap-2">
            <TextField
                label={label}
                value={value}
                onChange={onChange}
                hint={hint}
                required={required}
            />
            <div className="flex flex-wrap items-center gap-3">
                {value && (
                    <Image
                        src={storageUrl(prefix + value)}
                        alt=""
                        width={40}
                        height={40}
                        unoptimized
                        className="size-10 shrink-0 rounded-lg bg-muted object-cover ring-1 ring-foreground/10"
                    />
                )}
                <input
                    id={inputId}
                    type="file"
                    accept={ACCEPT.join(',')}
                    disabled={busy}
                    className="peer sr-only"
                    onChange={(e) => {
                        void choose(e.target.files?.[0]);
                        e.target.value = '';
                    }}
                />
                <label
                    htmlFor={inputId}
                    className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-control px-3 text-sm font-medium peer-focus-visible:ring-3 peer-focus-visible:ring-ring peer-disabled:cursor-wait peer-disabled:opacity-60 hover:bg-muted md:h-9"
                >
                    <Upload className="size-4" aria-hidden />
                    {busy
                        ? 'Uploading…'
                        : value
                          ? `Upload a new ${noun}`
                          : `Upload ${noun}`}
                </label>
                <p
                    role="status"
                    className={
                        status?.tone === 'error'
                            ? 'text-xs text-destructive'
                            : 'text-xs text-muted-foreground'
                    }
                >
                    {status?.text}
                </p>
            </div>
        </div>
    );
}
