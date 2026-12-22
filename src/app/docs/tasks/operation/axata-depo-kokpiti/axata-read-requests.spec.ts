import { of, Subject, throwError } from 'rxjs';
import { AxataReadRequests } from './axata-read-requests';

describe('AxataReadRequests', () => {
  it('deduplicates active reads, cancels older filters and accepts only the latest result', () => {
    const requests = new AxataReadRequests();
    const first = new Subject<number>();
    const second = new Subject<number>();
    const receive = jasmine.createSpy('receive');
    const load = jasmine.createSpy('load').and.returnValues(first, second);
    requests.run('documents', 'old', load, receive, fail, () => undefined);
    requests.run('documents', 'old', load, receive, fail, () => undefined);
    requests.run('documents', 'new', load, receive, fail, () => undefined);
    expect(load).toHaveBeenCalledTimes(2);
    first.next(1);
    second.next(2);
    second.complete();
    expect(receive).toHaveBeenCalledOnceWith(2);
    expect(requests.busy('documents')).toBeFalse();
  });

  it('allows refresh after a synchronous completion', () => {
    const requests = new AxataReadRequests();
    const receive = jasmine.createSpy('receive');
    requests.run('report', 'same', () => of(1), receive, fail, () => undefined);
    requests.run('report', 'same', () => of(2), receive, fail, () => undefined);
    expect(receive).toHaveBeenCalledTimes(2);
    expect(requests.busy('report')).toBeFalse();
  });

  it('cleans up failed and synchronously throwing loaders', () => {
    const requests = new AxataReadRequests();
    const error = jasmine.createSpy('error');
    requests.run('report', 'a', () => throwError(() => 'offline'), () => undefined, error, () => undefined);
    requests.run('report', 'b', () => { throw new Error('failed'); }, () => undefined, error, () => undefined);
    expect(error).toHaveBeenCalledTimes(2);
    expect(requests.busy('report')).toBeFalse();
  });

  it('cancels all reads on destroy', () => {
    const requests = new AxataReadRequests();
    const source = new Subject<number>();
    const receive = jasmine.createSpy('receive');
    requests.run('report', 'a', () => source, receive, fail, () => undefined);
    requests.clear();
    source.next(1);
    expect(receive).not.toHaveBeenCalled();
    expect(requests.busy('report')).toBeFalse();
  });
});
