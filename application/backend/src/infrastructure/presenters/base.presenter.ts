import { PresenterInterface } from '../../domain/presenter/presenter.interface.js';

export class BasePresenter implements PresenterInterface {
  transform(data: unknown): unknown {
    return data;
  }
}
