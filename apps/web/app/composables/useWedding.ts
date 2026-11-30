import type { WeddingDetailDto } from '@wedding/types';
import type { InjectionKey, Ref } from 'vue';

const WEDDING_KEY: InjectionKey<Ref<WeddingDetailDto>> = Symbol('wedding');

/** Called by /dashboard/weddings/[id] after loading the wedding. */
export function provideWedding(wedding: Ref<WeddingDetailDto>): void {
  provide(WEDDING_KEY, wedding);
}

/** The wedding being managed. Child pages assign `wedding.value = …` after saving. */
export function useWedding(): Ref<WeddingDetailDto> {
  const wedding = inject(WEDDING_KEY);
  if (!wedding) {
    throw new Error('useWedding() can only be used inside /dashboard/weddings/[id]');
  }
  return wedding;
}
