import type { Form as FormType } from '@/components/form/types';
import { getRangePickerPresets } from '@/components/form/tools';
import {
  API_TYPE_ENUM,
  METHOD_ENUM,
  REQUEST_CONTENT_TYPE_ENUM,
  ENABLED_ENUM,
} from '@apps/dataManager/enum';
import type { DataManagerType } from '#/qt/dataManager';
import { cloneDeep } from 'lodash-es';
import dayjs from 'dayjs';

/** mock_data 列表搜索表单初始值（数据来源默认 USER） */
const initMockDataSearchForm: DataManagerType.GetMockDataPageParams = {
  type: 'USER',
};

/** mock_data 列表搜索表单项配置（outputManager 主表与拷入弹窗单源共用） */
const mockDataSearchFormColumns: FormType.FormItemOptions[] = [
  {
    label: 'ID',
    key: 'id',
    inputType: 'input',
  },
  {
    label: '数据来源',
    key: 'type',
    inputType: 'select',
    options: API_TYPE_ENUM,
  },
  {
    label: '请求Url',
    key: 'url',
    inputType: 'input',
  },
  {
    label: '请求类型',
    key: 'method',
    inputType: 'select',
    options: METHOD_ENUM,
  },
  {
    label: 'Content-Type',
    key: 'request_content_type',
    inputType: 'select',
    options: REQUEST_CONTENT_TYPE_ENUM,
  },
  {
    label: '启用状态',
    key: 'enabled',
    inputType: 'select',
    options: ENABLED_ENUM,
  },
  {
    label: '请求参数',
    key: 'params',
    inputType: 'input',
  },
  {
    label: '响应数据',
    key: 'response',
    inputType: 'input',
  },
  {
    label: '操作人',
    key: 'operator',
    inputType: 'input',
  },
  {
    label: '抓包会话',
    key: 'capture_session_id',
    inputType: 'input',
  },
  {
    label: '创建时间',
    key: 'create_time_range',
    inputType: 'rangePicker',
    inputProps: {
      presets: getRangePickerPresets(),
    },
  },
];

const processBeforeMockDataSearchSubmit = (form: Record<string, any> = {}): Record<string, any> => {
  const formCp = cloneDeep(form);
  const submitForm: Record<string, any> = {};
  Object.keys(formCp).forEach(key => {
    const value = formCp[key];
    if (key !== 'create_time_range') {
      submitForm[key] = value;
      return;
    }

    if (!Array.isArray(value)) {
      return;
    }

    const [startTime, endTime] = value;
    if (!startTime || !endTime) {
      return;
    }

    submitForm['create_start_time'] = dayjs(startTime).startOf('day').format('YYYY-MM-DD HH:mm:ss');
    submitForm['create_end_time'] = dayjs(endTime).endOf('day').format('YYYY-MM-DD HH:mm:ss');
  });
  return submitForm;
};

/** 搜索表单布局配置 */
const mockDataSearchFormProps: Record<string, any> = {
  labelCol: { style: { width: '100px' } },
};

export {
  initMockDataSearchForm,
  mockDataSearchFormColumns,
  processBeforeMockDataSearchSubmit,
  mockDataSearchFormProps,
};
