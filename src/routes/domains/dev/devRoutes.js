import { lazy } from 'react';
import { IS_DEV } from '@/api/env';

const ActionCardsDevPage = lazy(() => import('@/pages/dev/ActionCardsDevPage'));

export default IS_DEV
  ? [
      /** 확인 카드 모음: 카드가 반려동물·초대 이름을 조회해 로그인 필요 */
      {
        layout: 'user',
        auth: 'member',
        routes: [{ path: '/dev/action-cards', Component: ActionCardsDevPage }],
      },
    ]
  : [];
