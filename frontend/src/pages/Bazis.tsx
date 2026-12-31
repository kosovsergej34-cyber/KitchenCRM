import { useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  App,
  Button,
  Card,
  Col,
  Descriptions,
  Divider,
  Drawer,
  Empty,
  Form,
  Input,
  Modal,
  Row,
  Select,
  Space,
  Spin,
  Statistic,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import {
  ApartmentOutlined,
  FileAddOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import api from '../api/client';
import { useAuthStore } from '../hooks/useAuth';

const { Title, Text } = Typography;

type ManifestPreview = {
  projectName: string;
  partsCount: number;
  materialsCount: number;
  hardwareCount: number;
};

type BazisProject = {
  id: string;
  orderId: string;
  order?: { id: string; number: string };
  version: number;
  importStatus: string;
  importedAt?: string | null;
  sourceFileUrl?: string | null;
  manifestHash?: string | null;
  partsCount: number;
  materialsCount: number;
  hardwareCount: number;
};

type BazisPart = {
  id: string;
  name: string;
  quantity: number;
  length?: number | null;
  width?: number | null;
  thickness?: number | null;
  materialCode?: string | null;
  materialName?: string | null;
  edgeInfo?: string | null;
  operations?: string | null;
  holes?: string | null;
};

type BazisProjectDetails = BazisProject & {
  parts: BazisPart[];
  order?: { id: string; number: string };
};

type BazisMaterialMapping = {
  id: string;
  bazisCode: string;
  bazisName: string;
  systemMaterialId?: string | null;
  systemName?: string | null;
  category?: string | null;
};

type PriceItem = {
  id: string;
  name: string;
  category: string;
  unit: string;
  unitPrice: string | number;
};

type OrderOption = {
  id: string;
  number: string;
  client?: { firstName?: string; lastName?: string };
};

type MappingFormValues = {
  bazisCode?: string;
  bazisName?: string;
  systemMaterialId: string;
  category?: string;
};

const STATUS_LABELS: Record<string, string> = {
  pending: 'Ожидает',
  imported: 'Импортирован',
  error: 'Ошибка',
};

const STATUS_COLORS: Record<string, string> = {
  pending: 'gold',
  imported: 'green',
  error: 'red',
};

const CATEGORY_OPTIONS = [
  { value: 'corpus', label: 'Корпус' },
  { value: 'facades', label: 'Фасады' },
  { value: 'hardware', label: 'Фурнитура' },
  { value: 'other', label: 'Прочее' },
];

function validateManifest(value: unknown): ManifestPreview {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Корень JSON должен быть объектом.');
  }

  const manifest = value as Record<string, unknown>;

  if (typeof manifest.projectName !== 'string' || !manifest.projectName.trim()) {
    throw new Error('В манифесте отсутствует projectName.');
  }

  if (!Array.isArray(manifest.parts)) {
    throw new Error('В манифесте отсутствует массив parts.');
  }

  if (!Array.isArray(manifest.materials)) {
    throw new Error('В манифесте отсутствует массив materials.');
  }

  const invalidPart = manifest.parts.find((part) =>
    !part ||
    typeof part !== 'object' ||
    typeof (part as Record<string, unknown>).name !== 'string'
  );

  if (invalidPart) {
    throw new Error('У каждой детали в parts должно быть поле name.');
  }

  const invalidMaterial = manifest.materials.find((material) => {
    if (!material || typeof material !== 'object') return true;
    const item = material as Record<string, unknown>;
    return typeof item.code !== 'string' || typeof item.name !== 'string';
  });

  if (invalidMaterial) {
    throw new Error('У каждого материала должны быть поля code и name.');
  }

  return {
    projectName: manifest.projectName,
    partsCount: manifest.parts.length,
    materialsCount: manifest.materials.length,
    hardwareCount: Array.isArray(manifest.hardware) ? manifest.hardware.length : 0,
  };
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Не удалось прочитать файл.'));
        return;
      }

      const comma = reader.result.indexOf(',');
      if (comma < 0) {
        reject(new Error('Не удалось преобразовать файл в Base64.'));
        return;
      }

      resolve(reader.result.slice(comma + 1));
    };

    reader.onerror = () => reject(new Error('Ошибка чтения файла.'));
    reader.readAsDataURL(file);
  });
}

function formatDimension(value?: number | null): string {
  return value == null ? '—' : Number(value).toLocaleString('ru-RU');
}

function getErrorMessage(error: unknown): string {
  const err = error as {
    response?: { data?: { message?: string } };
    message?: string;
  };

  return err.response?.data?.message || err.message || 'Не удалось выполнить операцию.';
}

export default function Bazis() {
  const queryClient = useQueryClient();
  const { message } = App.useApp();
  const { user } = useAuthStore();
  const canManageMappings = ['OWNER', 'MANAGER', 'DESIGNER'].includes(user?.role || '');

  const [orderFilter, setOrderFilter] = useState<string>();
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [mappingOpen, setMappingOpen] = useState(false);
  const [editingMapping, setEditingMapping] = useState<BazisMaterialMapping | null>(null);
  const [manifestFile, setManifestFile] = useState<File | null>(null);
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [manifestPreview, setManifestPreview] = useState<ManifestPreview | null>(null);
  const [manifestError, setManifestError] = useState<string | null>(null);

  const manifestInputRef = useRef<HTMLInputElement>(null);
  const sourceInputRef = useRef<HTMLInputElement>(null);
  const [importForm] = Form.useForm<{ orderId: string }>();
  const [mappingForm] = Form.useForm<MappingFormValues>();

  const projectsQuery = useQuery({
    queryKey: ['bazis-projects', orderFilter],
    queryFn: async () => {
      const response = await api.get('/bazis', {
        params: orderFilter ? { orderId: orderFilter } : undefined,
      });
      return (response.data.data || []) as BazisProject[];
    },
  });

  const mappingsQuery = useQuery({
    queryKey: ['bazis-mappings'],
    queryFn: async () => {
      const response = await api.get('/bazis/mappings');
      return (response.data.data || []) as BazisMaterialMapping[];
    },
  });

  const ordersQuery = useQuery({
    queryKey: ['orders-for-bazis'],
    queryFn: async () => {
      const response = await api.get('/orders', { params: { page: 1, pageSize: 100 } });
      return (response.data.data || []) as OrderOption[];
    },
  });

  const priceItemsQuery = useQuery({
    queryKey: ['bazis-price-items'],
    enabled: canManageMappings,
    queryFn: async () => {
      const response = await api.get('/calculations/price-items', {
        params: { isActive: 'true' },
      });
      return (response.data.data || []) as PriceItem[];
    },
  });

  const projectQuery = useQuery({
    queryKey: ['bazis-project', selectedProjectId],
    enabled: Boolean(selectedProjectId),
    queryFn: async () => {
      const response = await api.get('/bazis/' + selectedProjectId);
      return response.data.data as BazisProjectDetails;
    },
  });

  const unmappedQuery = useQuery({
    queryKey: ['bazis-unmapped', selectedProjectId],
    enabled: Boolean(selectedProjectId),
    queryFn: async () => {
      const response = await api.get('/bazis/' + selectedProjectId + '/unmapped');
      return (response.data.data || []) as Array<{ bazisCode: string; bazisName: string }>;
    },
  });

  const projects = projectsQuery.data || [];
  const mappings = mappingsQuery.data || [];
  const orders = ordersQuery.data || [];
  const priceItems = priceItemsQuery.data || [];

  const statistics = useMemo(() => ({
    projects: projects.length,
    parts: projects.reduce((sum, item) => sum + (item.partsCount || 0), 0),
    unmapped: mappings.filter((item) => !item.systemMaterialId).length,
  }), [projects, mappings]);

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['bazis-projects'] });
    queryClient.invalidateQueries({ queryKey: ['bazis-mappings'] });
  };

  const clearImportFiles = () => {
    setManifestFile(null);
    setSourceFile(null);
    setManifestPreview(null);
    setManifestError(null);
    if (manifestInputRef.current) manifestInputRef.current.value = '';
    if (sourceInputRef.current) sourceInputRef.current.value = '';
  };

  const openImport = () => {
    clearImportFiles();
    importForm.resetFields();
    setImportOpen(true);
  };

  const handleManifestSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0] || null;
    event.currentTarget.value = '';
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setManifestFile(null);
      setManifestPreview(null);
      setManifestError('Манифест должен быть не больше 5 МБ.');
      return;
    }

    setManifestFile(file);
    setManifestError(null);
    setManifestPreview(null);

    void file.text()
      .then((text) => validateManifest(JSON.parse(text)))
      .then(setManifestPreview)
      .catch((error: unknown) => setManifestError(getErrorMessage(error)));
  };

  const handleSourceSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0] || null;
    event.currentTarget.value = '';
    if (!file) return;

    if (file.size > 25 * 1024 * 1024) {
      setSourceFile(null);
      message.error('Исходный .b3d должен быть не больше 25 МБ.');
      return;
    }

    if (!file.name.toLowerCase().endsWith('.b3d')) {
      setSourceFile(null);
      message.error('Выберите исходный файл с расширением .b3d.');
      return;
    }

    setSourceFile(file);
  };

  const importMutation = useMutation({
    mutationFn: async (values: { orderId: string }) => {
      if (!manifestFile) throw new Error('Сначала выберите JSON-манифест.');
      if (!manifestPreview || manifestError) throw new Error('Исправьте JSON-манифест перед импортом.');

      const encodedSize =
        Math.ceil(manifestFile.size / 3) * 4 +
        (sourceFile ? Math.ceil(sourceFile.size / 3) * 4 : 0);

      if (encodedSize + 8192 > 35 * 1024 * 1024) {
        throw new Error('Суммарный размер файлов слишком велик для одного запроса. Уменьшите размер .b3d.');
      }

      const payload: {
        orderId: string;
        manifestBase64: string;
        sourceFileBase64?: string;
        sourceFileName?: string;
      } = {
        orderId: values.orderId,
        manifestBase64: await fileToBase64(manifestFile),
      };

      if (sourceFile) {
        payload.sourceFileBase64 = await fileToBase64(sourceFile);
        payload.sourceFileName = sourceFile.name;
      }

      const response = await api.post('/bazis/upload', payload);
      return response.data.data as { project: BazisProject; partsCreated: number };
    },
    onSuccess: (result) => {
      message.success('Импорт завершён. Деталей: ' + result.partsCreated + '.');
      setImportOpen(false);
      importForm.resetFields();
      clearImportFiles();
      refreshAll();
    },
    onError: (error: unknown) => message.error(getErrorMessage(error)),
  });

  const mappingMutation = useMutation({
    mutationFn: async (values: MappingFormValues) => {
      const priceItem = priceItems.find((item) => item.id === values.systemMaterialId);
      if (!priceItem) throw new Error('Выберите материал из справочника.');

      const mappingData = {
        systemMaterialId: priceItem.id,
        systemName: priceItem.name,
        category: values.category || undefined,
      };

      if (editingMapping) {
        const response = await api.patch('/bazis/mappings/' + editingMapping.id, mappingData);
        return response.data.data;
      }

      const response = await api.post('/bazis/mappings', {
        bazisCode: values.bazisCode?.trim(),
        bazisName: values.bazisName?.trim(),
        ...mappingData,
      });
      return response.data.data;
    },
    onSuccess: () => {
      message.success('Сопоставление материала сохранено.');
      setMappingOpen(false);
      setEditingMapping(null);
      mappingForm.resetFields();
      queryClient.invalidateQueries({ queryKey: ['bazis-mappings'] });
      queryClient.invalidateQueries({ queryKey: ['bazis-unmapped'] });
    },
    onError: (error: unknown) => message.error(getErrorMessage(error)),
  });

  const openNewMapping = () => {
    setEditingMapping(null);
    mappingForm.resetFields();
    setMappingOpen(true);
  };

  const openEditMapping = (mapping: BazisMaterialMapping) => {
    setEditingMapping(mapping);
    mappingForm.setFieldsValue({
      systemMaterialId: mapping.systemMaterialId || undefined,
      category: mapping.category || undefined,
    });
    setMappingOpen(true);
  };

  const projectColumns = [
    {
      title: 'Заказ',
      key: 'order',
      render: (_: unknown, record: BazisProject) => record.order?.number || '—',
    },
    {
      title: 'Версия',
      dataIndex: 'version',
      key: 'version',
      render: (value: number) => 'v' + value,
    },
    { title: 'Деталей', dataIndex: 'partsCount', key: 'partsCount' },
    { title: 'Материалов', dataIndex: 'materialsCount', key: 'materialsCount' },
    { title: 'Фурнитуры', dataIndex: 'hardwareCount', key: 'hardwareCount' },
    {
      title: 'Статус',
      dataIndex: 'importStatus',
      key: 'importStatus',
      render: (value: string) => (
        <Tag color={STATUS_COLORS[value] || 'default'}>{STATUS_LABELS[value] || value}</Tag>
      ),
    },
    {
      title: 'Импортирован',
      dataIndex: 'importedAt',
      key: 'importedAt',
      render: (value?: string | null) => value ? new Date(value).toLocaleString('ru-RU') : '—',
    },
    {
      title: '',
      key: 'actions',
      render: (_: unknown, record: BazisProject) => (
        <Button size="small" onClick={() => setSelectedProjectId(record.id)}>Открыть</Button>
      ),
    },
  ];

  const mappingColumns = [
    { title: 'Код БАЗИС', dataIndex: 'bazisCode', key: 'bazisCode' },
    { title: 'Название БАЗИС', dataIndex: 'bazisName', key: 'bazisName' },
    {
      title: 'Категория',
      dataIndex: 'category',
      key: 'category',
      render: (value?: string | null) => value ? <Tag>{value}</Tag> : '—',
    },
    {
      title: 'Материал CRM',
      key: 'systemName',
      render: (_: unknown, record: BazisMaterialMapping) => record.systemMaterialId
        ? <span>{record.systemName || 'Материал сопоставлен'}</span>
        : <Tag color="orange">Не сопоставлен</Tag>,
    },
    {
      title: 'Действия',
      key: 'actions',
      render: (_: unknown, record: BazisMaterialMapping) => canManageMappings
        ? <Button size="small" onClick={() => openEditMapping(record)}>
            {record.systemMaterialId ? 'Изменить' : 'Сопоставить'}
          </Button>
        : '—',
    },
  ];

  const detail = projectQuery.data;
  const detailParts = detail?.parts || [];
  const unmappedMaterials = unmappedQuery.data || [];

  const partsColumns = [
    { title: 'Деталь', dataIndex: 'name', key: 'name' },
    { title: 'Кол-во', dataIndex: 'quantity', key: 'quantity', width: 90 },
    {
      title: 'Размеры, мм',
      key: 'dimensions',
      render: (_: unknown, record: BazisPart) =>
        formatDimension(record.length) + ' × ' +
        formatDimension(record.width) + ' × ' +
        formatDimension(record.thickness),
    },
    {
      title: 'Материал',
      key: 'material',
      render: (_: unknown, record: BazisPart) =>
        record.materialName || record.materialCode || '—',
    },
    { title: 'Код', dataIndex: 'materialCode', key: 'materialCode', render: (value?: string | null) => value || '—' },
  ];

  return (
    <div>
      <Space style={{ width: '100%', justifyContent: 'space-between', marginBottom: 16 }} align="start">
        <div>
          <Title level={3} style={{ margin: 0 }}>БАЗИС-Мебельщик</Title>
          <Text type="secondary">
            Проекты, спецификации и материалы из существующего подключения BAZIS Bridge / MCP.
          </Text>
        </div>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={refreshAll} loading={projectsQuery.isFetching || mappingsQuery.isFetching}>
            Обновить
          </Button>
          <Button type="primary" icon={<FileAddOutlined />} onClick={openImport}>
            Импорт проекта
          </Button>
        </Space>
      </Space>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} sm={8}>
          <Card><Statistic title="Импортированные проекты" value={statistics.projects} /></Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card><Statistic title="Деталей в проектах" value={statistics.parts} /></Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card
            style={{ cursor: canManageMappings ? 'pointer' : 'default' }}
            onClick={() => {
              if (canManageMappings) {
                const tab = document.querySelector<HTMLElement>('[data-bazis-tab="mappings"]');
                tab?.click();
              }
            }}
          >
            <Statistic
              title="Материалов без сопоставления"
              value={statistics.unmapped}
              valueStyle={{ color: statistics.unmapped ? '#d48806' : '#389e0d' }}
            />
          </Card>
        </Col>
      </Row>

      <Tabs
        items={[
          {
            key: 'projects',
            label: 'Проекты',
            children: (
              <Card>
                <Space style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }} wrap>
                  <Select
                    allowClear
                    showSearch
                    optionFilterProp="label"
                    placeholder="Все заказы"
                    style={{ width: 320, maxWidth: '100%' }}
                    value={orderFilter}
                    onChange={(value) => setOrderFilter(value)}
                    options={orders.map((order) => ({
                      value: order.id,
                      label: order.number + ' — ' +
                        (order.client ? order.client.firstName + ' ' + order.client.lastName : 'Клиент'),
                    }))}
                  />
                  <Text type="secondary">Версии проектов хранятся отдельно, исходники не перезаписываются.</Text>
                </Space>
                {projectsQuery.isError ? (
                  <Alert type="error" showIcon message="Не удалось загрузить проекты БАЗИС." />
                ) : (
                  <Table
                    rowKey="id"
                    loading={projectsQuery.isLoading}
                    dataSource={projects}
                    columns={projectColumns}
                    pagination={{ pageSize: 20 }}
                    locale={{ emptyText: <Empty description="Проектов пока нет. Импортируйте манифест из БАЗИС." /> }}
                  />
                )}
              </Card>
            ),
          },
          {
            key: 'mappings',
            label: 'Сопоставление материалов',
            children: (
              <Card>
                <Space style={{ width: '100%', justifyContent: 'space-between', marginBottom: 16 }} wrap>
                  <Text type="secondary">
                    Сопоставьте код материала БАЗИС с позицией внутреннего прейскуранта.
                  </Text>
                  {canManageMappings && (
                    <Button type="primary" icon={<PlusOutlined />} onClick={openNewMapping}>
                      Добавить сопоставление
                    </Button>
                  )}
                </Space>
                <Table
                  rowKey="id"
                  loading={mappingsQuery.isLoading}
                  dataSource={mappings}
                  columns={mappingColumns}
                  pagination={{ pageSize: 20 }}
                  locale={{ emptyText: <Empty description="Сопоставлений пока нет. Они появятся после первого импорта." /> }}
                />
              </Card>
            ),
          },
        ]}
      />

      <Drawer
        title={detail ? 'Заказ ' + (detail.order?.number || '—') + ' · версия v' + detail.version : 'Проект БАЗИС'}
        width={1080}
        open={Boolean(selectedProjectId)}
        onClose={() => setSelectedProjectId(null)}
        destroyOnClose
      >
        {projectQuery.isLoading ? (
          <Spin />
        ) : projectQuery.isError ? (
          <Alert type="error" showIcon message="Не удалось загрузить проект." />
        ) : detail ? (
          <>
            <Descriptions bordered size="small" column={{ xs: 1, sm: 2, md: 3 }}>
              <Descriptions.Item label="Статус">
                <Tag color={STATUS_COLORS[detail.importStatus] || 'default'}>
                  {STATUS_LABELS[detail.importStatus] || detail.importStatus}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Импортирован">
                {detail.importedAt ? new Date(detail.importedAt).toLocaleString('ru-RU') : '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Исходный .b3d">
                {detail.sourceFileUrl ? <Tag color="green">В архиве</Tag> : <Tag>Не приложен</Tag>}
              </Descriptions.Item>
              <Descriptions.Item label="Деталей">{detail.partsCount}</Descriptions.Item>
              <Descriptions.Item label="Материалов">{detail.materialsCount}</Descriptions.Item>
              <Descriptions.Item label="Фурнитуры">{detail.hardwareCount}</Descriptions.Item>
            </Descriptions>

            {detail.manifestHash && (
              <div style={{ marginTop: 12 }}>
                <Text type="secondary">SHA-256 манифеста: </Text>
                <Text code copyable>{detail.manifestHash}</Text>
              </div>
            )}

            <Divider />

            {unmappedMaterials.length > 0 && (
              <Alert
                type="warning"
                showIcon
                style={{ marginBottom: 16 }}
                message={'Требуется сопоставить материалов: ' + unmappedMaterials.length}
                description={unmappedMaterials.map((item) =>
                  item.bazisName + ' (' + item.bazisCode + ')'
                ).join('; ')}
              />
            )}

            <Tabs
              items={[
                {
                  key: 'parts',
                  label: 'Детали (' + detailParts.length + ')',
                  children: (
                    <Table
                      rowKey="id"
                      size="small"
                      dataSource={detailParts}
                      columns={partsColumns}
                      pagination={{ pageSize: 15 }}
                      scroll={{ x: 760 }}
                    />
                  ),
                },
                {
                  key: 'unmapped',
                  label: 'Несопоставленные материалы (' + unmappedMaterials.length + ')',
                  children: unmappedQuery.isLoading ? <Spin /> : (
                    <Table
                      rowKey="bazisCode"
                      size="small"
                      dataSource={unmappedMaterials}
                      columns={[
                        { title: 'Код БАЗИС', dataIndex: 'bazisCode', key: 'bazisCode' },
                        { title: 'Название', dataIndex: 'bazisName', key: 'bazisName' },
                        {
                          title: 'Действие',
                          key: 'action',
                          render: (_: unknown, item: { bazisCode: string; bazisName: string }) => {
                            const mapping = mappings.find((entry) => entry.bazisCode === item.bazisCode);
                            return mapping && canManageMappings
                              ? <Button size="small" onClick={() => openEditMapping(mapping)}>Сопоставить</Button>
                              : mapping ? <Tag color="orange">Требует сопоставления</Tag> : '—';
                          },
                        },
                      ]}
                      pagination={false}
                    />
                  ),
                },
              ]}
            />
          </>
        ) : <Empty description="Проект не выбран." />}
      </Drawer>

      <Modal
        title="Импорт проекта из БАЗИС"
        open={importOpen}
        onCancel={() => {
          setImportOpen(false);
          clearImportFiles();
        }}
        onOk={() => importForm.submit()}
        okText="Импортировать"
        cancelText="Отмена"
        confirmLoading={importMutation.isPending}
        destroyOnClose
      >
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message="Используется существующий канал обмена БАЗИС."
          description="Обязателен JSON-манифест Bridge. Исходный .b3d можно приложить для архива; сервер не разбирает его бинарную структуру."
        />

        <Form form={importForm} layout="vertical" onFinish={(values) => importMutation.mutate(values)}>
          <Form.Item
            name="orderId"
            label="Заказ CRM"
            rules={[{ required: true, message: 'Выберите заказ.' }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder="Выберите заказ, к которому привязать проект"
              loading={ordersQuery.isLoading}
              options={orders.map((order) => ({
                value: order.id,
                label: order.number + ' — ' +
                  (order.client ? order.client.firstName + ' ' + order.client.lastName : 'Клиент'),
              }))}
            />
          </Form.Item>

          <Form.Item label="JSON-манифест (обязательно)">
            <Space wrap>
              <Button onClick={() => manifestInputRef.current?.click()}>Выбрать JSON</Button>
              {manifestFile && (
                <Tag closable onClose={() => {
                  setManifestFile(null);
                  setManifestPreview(null);
                  setManifestError(null);
                }}>
                  {manifestFile.name}
                </Tag>
              )}
            </Space>
            <input
              ref={manifestInputRef}
              type="file"
              accept=".json,application/json"
              style={{ display: 'none' }}
              onChange={handleManifestSelect}
            />
            {manifestError && <Alert type="error" showIcon style={{ marginTop: 8 }} message={manifestError} />}
            {manifestPreview && (
              <Alert
                type="success"
                showIcon
                style={{ marginTop: 8 }}
                message={manifestPreview.projectName}
                description={
                  'Деталей: ' + manifestPreview.partsCount +
                  ' · Материалов: ' + manifestPreview.materialsCount +
                  ' · Фурнитуры: ' + manifestPreview.hardwareCount
                }
              />
            )}
          </Form.Item>

          <Form.Item label="Исходная 3D-модель (.b3d, необязательно)">
            <Space wrap>
              <Button onClick={() => sourceInputRef.current?.click()}>Выбрать .b3d</Button>
              {sourceFile && (
                <Tag closable onClose={() => setSourceFile(null)}>{sourceFile.name}</Tag>
              )}
            </Space>
            <input
              ref={sourceInputRef}
              type="file"
              accept=".b3d"
              style={{ display: 'none' }}
              onChange={handleSourceSelect}
            />
            <Text type="secondary" style={{ display: 'block', marginTop: 6 }}>
              Максимум 25 МБ. Файл сохраняется в архиве заказа и не изменяется.
            </Text>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={editingMapping ? 'Сопоставление материала БАЗИС' : 'Новое сопоставление'}
        open={mappingOpen}
        onCancel={() => {
          setMappingOpen(false);
          setEditingMapping(null);
          mappingForm.resetFields();
        }}
        onOk={() => mappingForm.submit()}
        okText="Сохранить"
        cancelText="Отмена"
        confirmLoading={mappingMutation.isPending}
        destroyOnClose
      >
        {editingMapping ? (
          <Descriptions size="small" column={1} style={{ marginBottom: 16 }}>
            <Descriptions.Item label="Код БАЗИС">{editingMapping.bazisCode}</Descriptions.Item>
            <Descriptions.Item label="Название БАЗИС">{editingMapping.bazisName}</Descriptions.Item>
          </Descriptions>
        ) : (
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 16 }}
            message="Добавление нового кода"
            description="Для уже импортированных материалов используйте действие «Сопоставить» в таблице."
          />
        )}

        {priceItemsQuery.isError && (
          <Alert type="error" showIcon message="Не удалось загрузить прейскурант CRM." />
        )}

        <Form
          form={mappingForm}
          layout="vertical"
          onFinish={(values) => mappingMutation.mutate(values)}
        >
          {!editingMapping && (
            <>
              <Form.Item
                name="bazisCode"
                label="Код материала БАЗИС"
                rules={[{ required: true, whitespace: true, message: 'Введите код материала.' }]}
              >
                <Input />
              </Form.Item>
              <Form.Item
                name="bazisName"
                label="Название материала БАЗИС"
                rules={[{ required: true, whitespace: true, message: 'Введите название материала.' }]}
              >
                <Input />
              </Form.Item>
            </>
          )}

          <Form.Item
            name="systemMaterialId"
            label="Материал внутреннего прейскуранта"
            rules={[{ required: true, message: 'Выберите позицию прейскуранта.' }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder="Найти материал в прейскуранте"
              loading={priceItemsQuery.isLoading}
              options={priceItems.map((item) => ({
                value: item.id,
                label: item.name + ' · ' + item.unit + ' · ' +
                  Number(item.unitPrice).toLocaleString('ru-RU'),
              }))}
            />
          </Form.Item>

          <Form.Item name="category" label="Категория">
            <Select allowClear options={CATEGORY_OPTIONS} placeholder="Выберите категорию" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
