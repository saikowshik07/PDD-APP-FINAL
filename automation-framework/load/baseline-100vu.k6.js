import http from 'k6/http';
import { check } from 'k6';
import { Counter } from 'k6/metrics';

const BASE_URL = (__ENV.BACKEND_URL || __ENV.SIGNVISION_BASE_URL || 'http://127.0.0.1:5000').replace(/\/+$/, '');
const VUS = Number(__ENV.K6_VUS || 100);
const DURATION = (__ENV.K6_DURATION || '1m').trim();

const http200Count = new Counter('http_status_200');
const http429Count = new Counter('http_status_429');
const httpOtherErrCount = new Counter('http_status_other_non200');

export const options = {
  vus: VUS,
  duration: DURATION,
  thresholds: {
    http_req_failed: ['rate<0.05'],
    http_req_duration: ['p(95)<1500']
  }
};

export default function () {
  const res = http.get(`${BASE_URL}/api/health`, { timeout: '10s' });
  if (res.status === 200) http200Count.add(1);
  else if (res.status === 429) http429Count.add(1);
  else httpOtherErrCount.add(1);

  check(res, {
    'status is 200': (r) => r.status === 200
  });
}
