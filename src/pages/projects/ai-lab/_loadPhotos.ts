import type { SamplePhotos } from '../../../vendor/ai-lab/core/_modes';
import street from '@content/photos/2018/6-21/1.jpg';
import meerkat from '@content/photos/2020/9-15/animal.jpg';
import horse from '@content/photos/2020/10-10/horse.jpg';
import sunrise2 from '@content/photos/2020/10-10/sunrise2.jpg';
import sunrise from '@content/photos/2020/10-10/sunrise.jpg';
import train from '@content/photos/2022/11-23/3.jpg';
import { getImage } from 'astro:assets';

async function sample(src: typeof horse) {
  return (await getImage({ format: 'webp', src, width: 720 })).src;
}

export async function loadSamplePhotos(): Promise<SamplePhotos> {
  const [field, animal, city, dawn, lake, railway] = await Promise.all([
    sample(horse),
    sample(meerkat),
    sample(street),
    sample(sunrise),
    sample(sunrise2),
    sample(train),
  ]);
  return { horse: field, meerkat: animal, street: city, sunrise: dawn, sunrise2: lake, train: railway };
}
