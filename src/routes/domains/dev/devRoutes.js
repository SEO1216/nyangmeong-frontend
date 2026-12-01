import { lazy } from 'react';
import { IS_DEV } from '@/api/env';

const SubPageDevPage = lazy(() => import('@/pages/dev/SubPageDevPage'));
const ActionCardsDevPage = lazy(() => import('@/pages/dev/ActionCardsDevPage'));

/** SubPageDevPage: 각 섹션 화면이 SubPageLayout으로 옮겨 가면 지움 */
export default IS_DEV
  ? [
      {
        layout: 'user',
        auth: 'public',
        routes: [{ path: '/dev/sub-page', Component: SubPageDevPage }],
      },
      /** 확인 카드 모음: 카드가 반려동물·초대 이름을 조회해 로그인 필요 */
      {
        layout: 'user',
        auth: 'member',
        routes: [{ path: '/dev/action-cards', Component: ActionCardsDevPage }],
      },
    ]
  : [];
