import { StatusObjectDto } from './status.dto.interface.js';
import { MetaDto } from './meta.dto.interface.js';
import { ModelInterface } from '../../../model/model.interface.js';

export interface ResponseDtoInterface {
  status: StatusObjectDto;
  data: ModelInterface | ModelInterface[];
  meta: MetaDto;
}
