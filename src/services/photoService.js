import { File } from 'expo-file-system';
import { supabase } from "../lib/supabase";

const BUCKET = 'plant-images';
const MAX_SIZE = 5 * 1024 * 1024;

const extensions = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
}

export async function uploadPlantPhoto(photo) {
    if (!photo?.uri) {
        throw new Error('Please select a photo');
    }

    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError) {
        throw authError;
    }

    if (!user) {
        throw new Error('Please sign in to upload a photo.');
    }

    const file = photo.file ?? new File(photo.uri);
    const contentType = photo.mimeType || file.type;
    const extension = extensions[contentType];

    if (!extension) {
        throw new Error('Please choose a JPEG, PNG, or WebP photo.');
    }

    if (file.exists === false || file.size === 0) {
        throw new Error('The selected photo could not be read.');
    }

    if (file.size > MAX_SIZE) {
        throw new Error('Please choose a photo smaller than 5 MB.');
    }

    const suffix = Math.random().toString(36).slice(2);
    const path = `${user.id}/${Date.now()}-${suffix}.${extension}`;
    const fileData = await file.arrayBuffer();

    const { error } = await supabase.storage
        .from(BUCKET)
        .upload(path, fileData, {
            contentType,
            upsert: false,
        });

    if (error) {
        throw error;
    }

    const { data } = supabase.storage
        .from(BUCKET)
        .getPublicUrl(path);

    return {
        imageUrl: data.publicUrl,
        path,
    }
}

export async function deletePlantPhoto(path) {
    const { error } = await supabase.storage
        .from(BUCKET)
        .remove([path]);

    if (error) {
        throw error;
    }
}

export async function deletePlantPhotoByUrl(imageUrl) {
    if (!imageUrl) {
        return;
    }

    const { data } = supabase.storage.from(BUCKET).getPublicUrl('');
    const prefix = `${data.publicUrl.replace(/\/$/, '')}/`;

    if (!imageUrl.startsWith(prefix)) {
        return;
    }

    const path = decodeURIComponent(imageUrl.slice(prefix.length).split('?')[0]);

    if (path) {
        await deletePlantPhoto(path);
    }
}