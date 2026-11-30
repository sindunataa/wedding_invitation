<script setup lang="ts">
import { formatEventDate, formatEventTime, type PersonDto, type PublicWeddingResponse } from '@wedding/types';

/**
 * Plain public invitation (Phase 2). Phase 6 replaces the body with the Design JSON renderer;
 * the data loading and 404 behaviour stay.
 */
const route = useRoute();
const api = useApi();
const slug = String(route.params.slug);

const { data: wedding } = await useAsyncData(`public-wedding:${slug}`, () =>
  api<PublicWeddingResponse>(`/public/weddings/${encodeURIComponent(slug)}`).then((r) => r.wedding),
);
if (!wedding.value) {
  throw createError({ statusCode: 404, statusMessage: 'Undangan tidak ditemukan', fatal: true });
}

const { groom, bride } = wedding.value.couple;
useSeoMeta({
  title: `${groom.nickname} & ${bride.nickname}`,
  description: `Undangan pernikahan ${groom.fullName ?? groom.nickname} & ${bride.fullName ?? bride.nickname}`,
  ogTitle: `Undangan Pernikahan ${groom.nickname} & ${bride.nickname}`,
  ogType: 'website',
});

function parents(person: PersonDto): string | null {
  const names = [person.fatherName, person.motherName].filter(Boolean);
  if (!names.length) return null;
  return `${person.childOrder ? `${person.childOrder} dari` : 'Dari'} ${names.join(' & ')}`;
}
</script>

<template>
  <main v-if="wedding" class="min-h-screen bg-brand-50">
    <div class="mx-auto max-w-[480px] bg-white shadow-sm">
      <section class="flex min-h-[90vh] flex-col items-center justify-center gap-6 px-6 py-16 text-center">
        <p class="text-xs tracking-[0.4em] text-brand-500 uppercase">The Wedding of</p>
        <h1 class="font-serif text-5xl leading-tight text-brand-700">
          {{ wedding.couple.groom.nickname }}
          <span class="block text-3xl text-brand-300">&amp;</span>
          {{ wedding.couple.bride.nickname }}
        </h1>
        <p v-if="wedding.events[0]" class="text-brand-700">{{ formatEventDate(wedding.events[0].date) }}</p>
      </section>

      <section class="space-y-10 border-t border-brand-100 px-6 py-16 text-center">
        <p class="text-sm text-brand-700">
          Dengan memohon rahmat dan ridho Tuhan Yang Maha Esa, kami bermaksud menyelenggarakan pernikahan kami.
        </p>
        <div v-for="(person, i) in [wedding.couple.groom, wedding.couple.bride]" :key="i" class="space-y-1">
          <p v-if="i === 1" class="pb-6 font-serif text-3xl text-brand-300">&amp;</p>
          <h2 class="font-serif text-2xl text-brand-900">{{ person.fullName ?? person.nickname }}</h2>
          <p v-if="parents(person)" class="text-sm text-brand-700">{{ parents(person) }}</p>
          <a
            v-if="person.instagram"
            :href="`https://instagram.com/${person.instagram}`"
            target="_blank"
            rel="noopener"
            class="text-sm text-brand-500 underline"
          >
            @{{ person.instagram }}
          </a>
        </div>
      </section>

      <section class="space-y-6 border-t border-brand-100 bg-brand-50 px-6 py-16">
        <article
          v-for="(event, i) in wedding.events"
          :key="i"
          class="space-y-2 rounded-2xl border border-brand-100 bg-white p-6 text-center"
        >
          <h3 class="font-serif text-2xl text-brand-900">{{ event.name }}</h3>
          <p class="font-semibold text-brand-700">{{ formatEventDate(event.date) }}</p>
          <p class="text-brand-700">{{ formatEventTime(event.startTime, event.endTime, wedding.timezone) }}</p>
          <p class="pt-2 font-semibold text-brand-900">{{ event.venueName }}</p>
          <p v-if="event.address" class="text-sm whitespace-pre-line text-brand-700">{{ event.address }}</p>
          <a
            v-if="event.mapsUrl"
            :href="event.mapsUrl"
            target="_blank"
            rel="noopener"
            class="mt-2 inline-block rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-900"
          >
            Buka peta
          </a>
        </article>
      </section>

      <footer class="px-6 py-10 text-center text-xs text-brand-500">
        Merupakan suatu kehormatan apabila Bapak/Ibu/Saudara/i berkenan hadir.
      </footer>
    </div>
  </main>
</template>
