import type { RouteRecordRaw } from 'vue-router';

const staticRoute: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'root',
    redirect: '/downloadProxy',
    children: [
      {
        path: '/downloadProxy',
        name: 'downloadProxy',
        component: () => import('@apps/configEdit/views/downloadProxy/index.vue'),
        meta: {
          title: 'downloadProxy',
        },
      },
    ],
  },
  {
    path: '/capture',
    name: 'captureConfig',
    component: () => import('@apps/configEdit/layouts/CaptureLayout/index.vue'),
    redirect: '/capture/rule',
    children: [
      {
        path: 'rule',
        name: 'captureRule',
        component: () => import('@apps/configEdit/views/captureRule/index.vue'),
        meta: {
          title: '触发规则',
        },
      },
      {
        path: 'eventType',
        name: 'captureEventType',
        component: () => import('@apps/configEdit/views/captureEventType/index.vue'),
        meta: {
          title: '事件类型',
        },
      },
      {
        path: 'sink',
        name: 'captureSink',
        component: () => import('@apps/configEdit/views/captureSink/index.vue'),
        meta: {
          title: '投递 sink',
        },
      },
    ],
  },
];

export default staticRoute;
