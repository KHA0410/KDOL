/* Giá chưa VAT từ PDF người dùng cung cấp; tái tạo bằng scripts/import-cloud.py. */
window.KDOL_CLOUD = {
  "source": "108_Huong dan trien khai Cloud 2026.pdf",
  "document": "208/TB-ĐHKD ngày 23/03/2026",
  "service": {
    "id": "cloud",
    "category_id": "cntt",
    "name": "VNPT Cloud",
    "sort_order": 6
  },
  "groups": [
    {
      "id": "compute",
      "name": "Máy chủ ảo"
    },
    {
      "id": "storage",
      "name": "Lưu trữ & sao lưu"
    },
    {
      "id": "gpu",
      "name": "Cloud GPU"
    },
    {
      "id": "kubernetes",
      "name": "Kubernetes"
    },
    {
      "id": "database",
      "name": "Cơ sở dữ liệu & tìm kiếm"
    },
    {
      "id": "kafka",
      "name": "Kafka"
    }
  ],
  "products": [
    {
      "id": "smartcloud",
      "name": "SmartCloud cơ bản",
      "group": "compute",
      "sourcePages": [
        4,
        5,
        6
      ],
      "columns": [
        [
          "cpu",
          "vCPU"
        ],
        [
          "ram",
          "RAM (GB)"
        ],
        [
          "storage",
          "SSD (GB)"
        ],
        [
          "ip",
          "IP"
        ],
        [
          "bandwidth",
          "TN (Mbps)"
        ]
      ],
      "discounts": [
        [
          6,
          3
        ],
        [
          12,
          4
        ],
        [
          24,
          6
        ]
      ],
      "kind": "package",
      "minMonths": 1,
      "effectiveDate": "2025-10-01",
      "plans": [
        {
          "id": "smc-01",
          "name": "SMC 01",
          "cpu": 1,
          "ram": 1,
          "storage": 20,
          "ip": 1,
          "bandwidth": 300,
          "price": 125000
        },
        {
          "id": "smc-02",
          "name": "SMC 02",
          "cpu": 2,
          "ram": 2,
          "storage": 20,
          "ip": 1,
          "bandwidth": 300,
          "price": 269000
        },
        {
          "id": "smc-03",
          "name": "SMC 03",
          "cpu": 2,
          "ram": 4,
          "storage": 20,
          "ip": 1,
          "bandwidth": 300,
          "price": 379000
        },
        {
          "id": "smc-04",
          "name": "SMC 04",
          "cpu": 4,
          "ram": 4,
          "storage": 40,
          "ip": 1,
          "bandwidth": 300,
          "price": 549000
        },
        {
          "id": "smc-05",
          "name": "SMC 05",
          "cpu": 4,
          "ram": 8,
          "storage": 40,
          "ip": 1,
          "bandwidth": 300,
          "price": 759000
        },
        {
          "id": "smc-06",
          "name": "SMC 06",
          "cpu": 6,
          "ram": 6,
          "storage": 60,
          "ip": 1,
          "bandwidth": 300,
          "price": 839000
        },
        {
          "id": "smc-07",
          "name": "SMC 07",
          "cpu": 8,
          "ram": 8,
          "storage": 80,
          "ip": 1,
          "bandwidth": 300,
          "price": 1120000
        },
        {
          "id": "smc-08",
          "name": "SMC 08",
          "cpu": 8,
          "ram": 16,
          "storage": 100,
          "ip": 1,
          "bandwidth": 300,
          "price": 1660000
        },
        {
          "id": "smc-09",
          "name": "SMC 09",
          "cpu": 12,
          "ram": 12,
          "storage": 100,
          "ip": 1,
          "bandwidth": 300,
          "price": 1690000
        },
        {
          "id": "smc-10",
          "name": "SMC 10",
          "cpu": 16,
          "ram": 16,
          "storage": 200,
          "ip": 1,
          "bandwidth": 300,
          "price": 2400000
        },
        {
          "id": "smc-11",
          "name": "SMC 11",
          "cpu": 16,
          "ram": 32,
          "storage": 200,
          "ip": 1,
          "bandwidth": 300,
          "price": 3380000
        },
        {
          "id": "smc-12",
          "name": "SMC 12",
          "cpu": 32,
          "ram": 32,
          "storage": 200,
          "ip": 1,
          "bandwidth": 300,
          "price": 4350000
        },
        {
          "id": "smc-13",
          "name": "SMC 13",
          "cpu": 48,
          "ram": 48,
          "storage": 200,
          "ip": 1,
          "bandwidth": 300,
          "price": 6300000
        },
        {
          "id": "smc-14",
          "name": "SMC 14",
          "cpu": 64,
          "ram": 64,
          "storage": 200,
          "ip": 1,
          "bandwidth": 300,
          "price": 8320000
        }
      ],
      "addons": [
        {
          "id": "cpu",
          "label": "vCPU",
          "unit": "vCPU",
          "price": 65000
        },
        {
          "id": "ram",
          "label": "RAM",
          "unit": "GB",
          "price": 65000
        },
        {
          "id": "ssd",
          "label": "SSD",
          "unit": "GB",
          "price": 2500
        },
        {
          "id": "hdd",
          "label": "HDD · khách hàng đang dùng",
          "unit": "GB",
          "price": null,
          "issue": "HDD có hai đơn giá 3.000đ và 1.300đ/GB/tháng ở trang 5; cần xác nhận trước khi báo giá."
        },
        {
          "id": "backup",
          "label": "Backup",
          "unit": "GB",
          "price": 1100
        },
        {
          "id": "ipv4",
          "label": "IPv4",
          "unit": "IP",
          "price": 100000
        },
        {
          "id": "ipv6",
          "label": "IPv6",
          "unit": "IP",
          "price": 30000
        },
        {
          "id": "domestic",
          "label": "Băng thông trong nước",
          "unit": "block 10 Mbps",
          "price": 86000
        },
        {
          "id": "international",
          "label": "Băng thông quốc tế",
          "unit": "block 1 Mbps",
          "price": 100000
        }
      ],
      "notes": [
        "Mỗi gói gồm 1 IPv4 hoặc 1 IPv6; băng thông chia sẻ; không giới hạn truyền dữ liệu.",
        "Khách hàng mới chỉ cung cấp lưu trữ SSD. HDD chỉ duy trì cho khách hàng đang dùng."
      ],
      "trial": {
        "days": 7,
        "planIds": [
          "smc-01",
          "smc-02",
          "smc-03",
          "smc-04",
          "smc-05",
          "smc-06"
        ],
        "limit": "1 gói tại một thời điểm; 1 lần/khách hàng/tháng.",
        "reclaimDays": 14
      }
    },
    {
      "id": "vpc",
      "name": "SmartCloud VPC",
      "group": "compute",
      "sourcePages": [
        5,
        6,
        17,
        18
      ],
      "columns": [
        [
          "cpu",
          "vCPU"
        ],
        [
          "ram",
          "RAM (GB)"
        ],
        [
          "storage",
          "SSD (GB)"
        ],
        [
          "ip",
          "IP"
        ],
        [
          "bandwidth",
          "TN (Mbps)"
        ],
        [
          "internalBandwidth",
          "Nội bộ (Mbps)"
        ]
      ],
      "discounts": [
        [
          6,
          3
        ],
        [
          12,
          4
        ],
        [
          24,
          6
        ]
      ],
      "kind": "package",
      "minMonths": 1,
      "effectiveDate": "2025-10-01",
      "plans": [
        {
          "id": "vpc-01",
          "name": "VPC 01",
          "cpu": 12,
          "ram": 12,
          "storage": 300,
          "ip": 1,
          "bandwidth": 300,
          "internalBandwidth": 1000,
          "price": 3290000
        }
      ],
      "addons": [
        {
          "id": "cpu",
          "label": "vCPU",
          "unit": "vCPU",
          "price": 65000
        },
        {
          "id": "ram",
          "label": "RAM",
          "unit": "GB",
          "price": 65000
        },
        {
          "id": "ssd",
          "label": "SSD",
          "unit": "GB",
          "price": 2500
        },
        {
          "id": "hdd",
          "label": "HDD · khách hàng đang dùng",
          "unit": "GB",
          "price": null,
          "issue": "HDD có hai đơn giá 3.000đ và 1.300đ/GB/tháng ở trang 5; cần xác nhận trước khi báo giá."
        },
        {
          "id": "backup",
          "label": "Backup",
          "unit": "GB",
          "price": 1100
        },
        {
          "id": "ipv4",
          "label": "IPv4",
          "unit": "IP",
          "price": 100000
        },
        {
          "id": "ipv6",
          "label": "IPv6",
          "unit": "IP",
          "price": 30000
        },
        {
          "id": "domestic",
          "label": "Băng thông trong nước",
          "unit": "block 10 Mbps",
          "price": 86000
        },
        {
          "id": "international",
          "label": "Băng thông quốc tế",
          "unit": "block 1 Mbps",
          "price": 100000
        },
        {
          "id": "lb-small",
          "label": "Load Balancer Small · 2.000 CCU",
          "unit": "gói",
          "price": 450000,
          "discounts": [
            [
              6,
              3
            ],
            [
              12,
              4
            ],
            [
              24,
              6
            ]
          ]
        },
        {
          "id": "lb-medium",
          "label": "Load Balancer Medium · 4.000 CCU",
          "unit": "gói",
          "price": 900000,
          "discounts": [
            [
              6,
              3
            ],
            [
              12,
              4
            ],
            [
              24,
              6
            ]
          ]
        }
      ],
      "notes": [
        "Mỗi gói gồm 1 IPv4 hoặc 1 IPv6; băng thông chia sẻ; không giới hạn truyền dữ liệu.",
        "Khách hàng mới chỉ cung cấp lưu trữ SSD. HDD chỉ duy trì cho khách hàng đang dùng.",
        "Gồm 1 Internet Gateway, 5 Router, 5 Subnet, 10 Security Group.",
        "Load Balancer chỉ bán kèm SmartCloud VPC; hỗ trợ HA, không giới hạn truyền dữ liệu (trang 17–18). Dùng thử LB tối đa 7 ngày, 1 gói, 1 lần/KH/tháng."
      ]
    },
    {
      "id": "advanced-smc",
      "name": "Advanced SmartCloud",
      "group": "compute",
      "sourcePages": [
        7,
        8
      ],
      "columns": [
        [
          "cpu",
          "vCPU"
        ],
        [
          "ram",
          "RAM (GB)"
        ],
        [
          "storage",
          "SSD (GB)"
        ],
        [
          "ip",
          "IP"
        ],
        [
          "bandwidth",
          "TN/QT (Mbps)"
        ]
      ],
      "discounts": [
        [
          6,
          3
        ],
        [
          12,
          4
        ],
        [
          24,
          6
        ]
      ],
      "kind": "package",
      "minMonths": 1,
      "effectiveDate": "2025-10-01",
      "plans": [
        {
          "id": "adv-smc01",
          "name": "ADV-SMC01",
          "cpu": 2,
          "ram": 4,
          "storage": 40,
          "bandwidth": "100/10",
          "ip": 1,
          "price": 729600
        },
        {
          "id": "adv-smc02",
          "name": "ADV-SMC02",
          "cpu": 4,
          "ram": 8,
          "storage": 80,
          "bandwidth": "100/10",
          "ip": 1,
          "price": 1349000
        },
        {
          "id": "adv-smc03",
          "name": "ADV-SMC03",
          "cpu": 4,
          "ram": 12,
          "storage": 80,
          "bandwidth": "100/10",
          "ip": 1,
          "price": 1673200
        }
      ],
      "addons": [
        {
          "id": "cpu",
          "label": "vCPU",
          "unit": "vCPU",
          "price": 90000
        },
        {
          "id": "ram",
          "label": "RAM",
          "unit": "GB",
          "price": 90000
        },
        {
          "id": "ssd",
          "label": "Block Storage SSD",
          "unit": "GB",
          "price": 3000
        },
        {
          "id": "ipv4",
          "label": "IPv4",
          "unit": "IP",
          "price": 100000
        },
        {
          "id": "ipv6",
          "label": "IPv6",
          "unit": "IP",
          "price": 30000
        },
        {
          "id": "domestic",
          "label": "Băng thông trong nước",
          "unit": "block 10 Mbps",
          "price": 86000
        },
        {
          "id": "international",
          "label": "Băng thông quốc tế",
          "unit": "block 1 Mbps",
          "price": 100000
        }
      ],
      "notes": [
        "Gồm 1 IPv4 hoặc 1 IPv6; băng thông chia sẻ TN/QT 100/10 Mbps; không giới hạn truyền dữ liệu."
      ],
      "trial": {
        "days": 7,
        "limit": "1 gói tại một thời điểm; 1 lần/khách hàng/tháng.",
        "reclaimDays": 14
      }
    },
    {
      "id": "advanced-vpc",
      "name": "Advanced VPC",
      "group": "compute",
      "sourcePages": [
        7,
        8
      ],
      "columns": [
        [
          "cpu",
          "vCPU"
        ],
        [
          "ram",
          "RAM (GB)"
        ],
        [
          "storage",
          "SSD (GB)"
        ],
        [
          "ip",
          "IP"
        ],
        [
          "bandwidth",
          "TN/QT (Mbps)"
        ]
      ],
      "discounts": [
        [
          6,
          3
        ],
        [
          12,
          4
        ],
        [
          24,
          6
        ]
      ],
      "kind": "package",
      "minMonths": 1,
      "effectiveDate": "2025-10-01",
      "plans": [
        {
          "id": "adv--vpc",
          "name": "ADV- VPC",
          "cpu": 6,
          "ram": 6,
          "storage": 100,
          "bandwidth": "100/10",
          "ip": 1,
          "price": 1406000
        }
      ],
      "addons": [
        {
          "id": "cpu",
          "label": "vCPU",
          "unit": "vCPU",
          "price": 90000
        },
        {
          "id": "ram",
          "label": "RAM",
          "unit": "GB",
          "price": 90000
        },
        {
          "id": "ssd",
          "label": "Block Storage SSD",
          "unit": "GB",
          "price": 3000
        },
        {
          "id": "ipv4",
          "label": "IPv4",
          "unit": "IP",
          "price": 100000
        },
        {
          "id": "ipv6",
          "label": "IPv6",
          "unit": "IP",
          "price": 30000
        },
        {
          "id": "domestic",
          "label": "Băng thông trong nước",
          "unit": "block 10 Mbps",
          "price": 86000
        },
        {
          "id": "international",
          "label": "Băng thông quốc tế",
          "unit": "block 1 Mbps",
          "price": 100000
        }
      ],
      "notes": [
        "Gồm 1 IPv4 hoặc 1 IPv6; băng thông chia sẻ TN/QT 100/10 Mbps; không giới hạn truyền dữ liệu."
      ],
      "trial": {
        "days": 7,
        "limit": "1 gói tại một thời điểm; 1 lần/khách hàng/tháng.",
        "reclaimDays": 14
      }
    },
    {
      "id": "backup",
      "name": "Cloud Backup",
      "group": "storage",
      "sourcePages": [
        9,
        10
      ],
      "columns": [],
      "discounts": [
        [
          6,
          3
        ],
        [
          12,
          4
        ],
        [
          24,
          6
        ]
      ],
      "kind": "tiered",
      "minMonths": 1,
      "effectiveDate": "2025-10-01",
      "plans": [],
      "addons": [],
      "notes": [
        "Đơn giá theo tổng dung lượng thuộc bậc giá, không cộng lũy tiến từng bậc."
      ],
      "step": 100,
      "minQuantity": 100,
      "tiers": [
        {
          "id": "backup-1",
          "name": "Cloud Backup 1",
          "min": 100,
          "max": 1000,
          "price": 2200
        },
        {
          "id": "backup-2",
          "name": "Cloud Backup 2",
          "min": 1100,
          "max": 5000,
          "price": 2100
        },
        {
          "id": "backup-3",
          "name": "Cloud Backup 3",
          "min": 5100,
          "max": 10000,
          "price": 2000
        },
        {
          "id": "backup-4",
          "name": "Cloud Backup 4",
          "min": 10100,
          "max": null,
          "price": 1900
        }
      ],
      "trial": {
        "days": 7,
        "gb": 100,
        "limit": "1 lần/khách hàng/tháng.",
        "reclaimDays": 14
      }
    },
    {
      "id": "object",
      "name": "Object Storage",
      "group": "storage",
      "sourcePages": [
        11,
        12
      ],
      "columns": [],
      "discounts": [
        [
          6,
          3
        ],
        [
          12,
          4
        ],
        [
          24,
          6
        ]
      ],
      "kind": "tiered",
      "minMonths": 1,
      "effectiveDate": "2025-10-01",
      "plans": [],
      "addons": [],
      "notes": [
        "Đơn giá theo tổng dung lượng thuộc bậc giá, không cộng lũy tiến từng bậc."
      ],
      "step": 50,
      "minQuantity": 50,
      "tiers": [
        {
          "id": "object-1",
          "name": "Object Storage 1",
          "min": 50,
          "max": 1000,
          "price": 900
        },
        {
          "id": "object-2",
          "name": "Object Storage 2",
          "min": 1050,
          "max": 5000,
          "price": 850
        },
        {
          "id": "object-3",
          "name": "Object Storage 3",
          "min": 5050,
          "max": 10000,
          "price": 800
        },
        {
          "id": "object-4",
          "name": "Object Storage 4",
          "min": 10050,
          "max": null,
          "price": 750
        }
      ],
      "trial": {
        "days": 7,
        "gb": 50,
        "limit": "1 lần/khách hàng/tháng.",
        "reclaimDays": 14
      }
    },
    {
      "id": "advanced-object",
      "name": "Advanced Object Storage",
      "group": "storage",
      "sourcePages": [
        13,
        14
      ],
      "columns": [],
      "discounts": [
        [
          6,
          3
        ],
        [
          12,
          4
        ],
        [
          24,
          5
        ]
      ],
      "kind": "tiered",
      "minMonths": 1,
      "effectiveDate": "2025-10-01",
      "plans": [],
      "addons": [],
      "notes": [
        "Đơn giá theo tổng dung lượng thuộc bậc giá, không cộng lũy tiến từng bậc."
      ],
      "step": 50,
      "minQuantity": 50,
      "tiers": [
        {
          "id": "advanced-object-1",
          "name": "Advanced Object Storage 1",
          "min": 50,
          "max": 1000,
          "price": 3000
        },
        {
          "id": "advanced-object-2",
          "name": "Advanced Object Storage 2",
          "min": 1050,
          "max": 5000,
          "price": 2800
        },
        {
          "id": "advanced-object-3",
          "name": "Advanced Object Storage 3",
          "min": 5050,
          "max": 10000,
          "price": 2600
        },
        {
          "id": "advanced-object-4",
          "name": "Advanced Object Storage 4",
          "min": 10050,
          "max": null,
          "price": 2400
        }
      ],
      "trial": {
        "days": 7,
        "gb": 50,
        "limit": "1 lần/khách hàng/tháng.",
        "reclaimDays": 14
      }
    },
    {
      "id": "file",
      "name": "File Storage",
      "group": "storage",
      "sourcePages": [
        15,
        16
      ],
      "columns": [],
      "discounts": [
        [
          6,
          3
        ],
        [
          12,
          4
        ],
        [
          24,
          6
        ]
      ],
      "kind": "tiered",
      "minMonths": 1,
      "effectiveDate": "2025-10-01",
      "plans": [],
      "addons": [],
      "notes": [
        "Hợp đồng tối thiểu 6 tháng; có thể thanh toán theo tháng.",
        "Tạm ngừng không tính phí tối đa 7 ngày."
      ],
      "step": 50,
      "minQuantity": 50,
      "tiers": [
        {
          "id": "file-1",
          "name": "File Storage 1",
          "min": 50,
          "max": 1000,
          "price": 1500
        },
        {
          "id": "file-2",
          "name": "File Storage 2",
          "min": 1050,
          "max": 5000,
          "price": 1390
        },
        {
          "id": "file-3",
          "name": "File Storage 3",
          "min": 5050,
          "max": 10000,
          "price": 1290
        },
        {
          "id": "file-4",
          "name": "File Storage 4",
          "min": 10050,
          "max": null,
          "price": 1090
        }
      ],
      "minContractMonths": 6,
      "trial": {
        "days": 7,
        "gb": 100,
        "limit": "1 lần/khách hàng/tháng.",
        "reclaimDays": 14
      }
    },
    {
      "id": "box",
      "name": "Cloud Box",
      "group": "storage",
      "sourcePages": [
        42,
        43
      ],
      "columns": [],
      "discounts": [
        [
          12,
          4
        ],
        [
          24,
          6
        ]
      ],
      "kind": "tiered",
      "minMonths": 6,
      "effectiveDate": "2026-01-01",
      "plans": [],
      "addons": [],
      "notes": [
        "Đơn giá theo tổng dung lượng thuộc bậc giá, không cộng lũy tiến từng bậc."
      ],
      "step": 50,
      "minQuantity": 50,
      "tiers": [
        {
          "id": "box-1",
          "name": "Cloud Box 1",
          "min": 50,
          "max": 250,
          "price": 460
        },
        {
          "id": "box-2",
          "name": "Cloud Box 2",
          "min": 300,
          "max": 500,
          "price": 435
        },
        {
          "id": "box-3",
          "name": "Cloud Box 3",
          "min": 550,
          "max": 1000,
          "price": 415
        },
        {
          "id": "box-4",
          "name": "Cloud Box 4",
          "min": 1000,
          "max": null,
          "price": 390
        }
      ],
      "ambiguousQuantities": [
        1000
      ],
      "issue": "Tại 1.000 GB, tài liệu ghi cả bậc 415đ và 390đ/GB/tháng (trang 42). Cần xác nhận đơn giá trước khi báo giá.",
      "trial": {
        "days": 14,
        "gb": 10,
        "limit": "1 lần/khách hàng.",
        "reclaimDays": 7
      }
    },
    {
      "id": "gpu",
      "name": "Cloud GPU",
      "group": "gpu",
      "sourcePages": [
        19,
        20
      ],
      "columns": [
        [
          "cpu",
          "vCPU"
        ],
        [
          "ram",
          "RAM (GB)"
        ],
        [
          "storage",
          "SSD (GB)"
        ],
        [
          "gpu",
          "GPU NVIDIA"
        ],
        [
          "ip",
          "IP"
        ],
        [
          "bandwidth",
          "TN (Mbps)"
        ]
      ],
      "discounts": [
        [
          6,
          3
        ],
        [
          12,
          4
        ],
        [
          24,
          6
        ]
      ],
      "kind": "package",
      "minMonths": 1,
      "effectiveDate": "2025-10-01",
      "plans": [
        {
          "id": "a30_gpu01",
          "name": "A30_GPU01",
          "cpu": 8,
          "ram": 16,
          "storage": 500,
          "gpu": "1 card A30",
          "bandwidth": 300,
          "ip": 1,
          "price": 8900000
        },
        {
          "id": "a100_gpu01",
          "name": "A100_GPU01",
          "cpu": 8,
          "ram": 16,
          "storage": 500,
          "gpu": "1 card A100",
          "bandwidth": 300,
          "ip": 1,
          "price": 23900000
        }
      ],
      "addons": [
        {
          "id": "cpu",
          "label": "vCPU",
          "unit": "vCPU",
          "price": 65000
        },
        {
          "id": "ram",
          "label": "RAM",
          "unit": "GB",
          "price": 65000
        },
        {
          "id": "ssd",
          "label": "SSD",
          "unit": "GB",
          "price": 2500
        },
        {
          "id": "a30",
          "label": "GPU NVIDIA A30 24GB",
          "unit": "card",
          "price": 7300000
        },
        {
          "id": "a100",
          "label": "GPU NVIDIA A100 80GB",
          "unit": "card",
          "price": 21000000
        }
      ],
      "notes": [
        "Không áp dụng dùng thử."
      ],
      "trialDisabled": true
    },
    {
      "id": "k8s",
      "name": "Kubernetes",
      "group": "kubernetes",
      "sourcePages": [
        21,
        22
      ],
      "columns": [
        [
          "cpu",
          "vCPU"
        ],
        [
          "ram",
          "RAM (GB)"
        ],
        [
          "storage",
          "Root Volume (GB)"
        ],
        [
          "ip",
          "IP"
        ],
        [
          "bandwidth",
          "TN (Mbps)"
        ]
      ],
      "discounts": [
        [
          6,
          3
        ],
        [
          12,
          5
        ],
        [
          24,
          7
        ]
      ],
      "kind": "package",
      "minMonths": 1,
      "effectiveDate": "2025-10-01",
      "plans": [
        {
          "id": "k8s.ci.large",
          "name": "k8s.ci.large",
          "cpu": 2,
          "ram": 4,
          "storage": 20,
          "ip": 1,
          "bandwidth": 300,
          "price": 498400
        },
        {
          "id": "k8s.ci.2xlarge",
          "name": "k8s.ci.2xlarge",
          "cpu": 8,
          "ram": 16,
          "storage": 100,
          "ip": 1,
          "bandwidth": 300,
          "price": 2244200
        },
        {
          "id": "k8s.ci.8xlarge",
          "name": "k8s.ci.8xlarge",
          "cpu": 32,
          "ram": 64,
          "storage": 200,
          "ip": 1,
          "bandwidth": 300,
          "price": 8313600
        },
        {
          "id": "k8s.ci.16xlarge",
          "name": "k8s.ci.16xlarge",
          "cpu": 64,
          "ram": 128,
          "storage": 250,
          "ip": 1,
          "bandwidth": 300,
          "price": 15928300
        },
        {
          "id": "k8s.mi.2xlarge",
          "name": "k8s.mi.2xlarge",
          "cpu": 8,
          "ram": 32,
          "storage": 150,
          "ip": 1,
          "bandwidth": 300,
          "price": 3624000
        },
        {
          "id": "k8s.mi.8xlarge",
          "name": "k8s.mi.8xlarge",
          "cpu": 32,
          "ram": 128,
          "storage": 250,
          "ip": 1,
          "bandwidth": 300,
          "price": 13371500
        },
        {
          "id": "k8s.mi.16xlarge",
          "name": "k8s.mi.16xlarge",
          "cpu": 64,
          "ram": 256,
          "storage": 250,
          "ip": 1,
          "bandwidth": 300,
          "price": 25599000
        },
        {
          "id": "k8s.ri.2xlarge",
          "name": "k8s.ri.2xlarge",
          "cpu": 8,
          "ram": 64,
          "storage": 200,
          "ip": 1,
          "bandwidth": 300,
          "price": 6355200
        },
        {
          "id": "k8s.ri.8xlarge",
          "name": "k8s.ri.8xlarge",
          "cpu": 32,
          "ram": 256,
          "storage": 250,
          "ip": 1,
          "bandwidth": 300,
          "price": 23096600
        },
        {
          "id": "k8s.hi.2xlarge",
          "name": "k8s.hi.2xlarge",
          "cpu": 8,
          "ram": 8,
          "storage": 100,
          "ip": 1,
          "bandwidth": 300,
          "price": 1577800
        },
        {
          "id": "k8s.hi.8xlarge",
          "name": "k8s.hi.8xlarge",
          "cpu": 32,
          "ram": 32,
          "storage": 150,
          "ip": 1,
          "bandwidth": 300,
          "price": 5582400
        }
      ],
      "addons": [
        {
          "id": "cpu",
          "label": "vCPU",
          "unit": "vCPU",
          "price": 85000
        },
        {
          "id": "ram",
          "label": "RAM",
          "unit": "GB",
          "price": 85000
        },
        {
          "id": "volume",
          "label": "Root Volume",
          "unit": "GB",
          "price": 2500
        }
      ],
      "notes": [],
      "trial": {
        "days": 7,
        "planIds": [
          "k8s.ci.large"
        ],
        "limit": "1 gói tại một thời điểm; 1 lần/khách hàng/tháng.",
        "reclaimDays": 5
      }
    },
    {
      "id": "advanced-k8s",
      "name": "Advanced Kubernetes",
      "group": "kubernetes",
      "sourcePages": [
        23,
        24
      ],
      "columns": [
        [
          "cpu",
          "vCPU"
        ],
        [
          "ram",
          "RAM (GB)"
        ],
        [
          "storage",
          "Data Volume (GB)"
        ],
        [
          "bandwidth",
          "TN (Mbps)"
        ]
      ],
      "discounts": [
        [
          6,
          3
        ],
        [
          12,
          4
        ],
        [
          24,
          5
        ]
      ],
      "kind": "package",
      "minMonths": 1,
      "effectiveDate": "2025-10-01",
      "plans": [
        {
          "id": "adv.ci.large",
          "name": "adv.ci.large",
          "cpu": 2,
          "ram": 4,
          "storage": 50,
          "bandwidth": 300,
          "price": 888000
        },
        {
          "id": "adv.ci.xlarge",
          "name": "adv.ci.xlarge",
          "cpu": 4,
          "ram": 8,
          "storage": 100,
          "bandwidth": 300,
          "price": 1740480
        },
        {
          "id": "adv.ci.2xlarge",
          "name": "adv.ci.2xlarge",
          "cpu": 8,
          "ram": 16,
          "storage": 150,
          "bandwidth": 300,
          "price": 3333960
        },
        {
          "id": "adv.ci.4xlarge",
          "name": "adv.ci.4xlarge",
          "cpu": 16,
          "ram": 32,
          "storage": 200,
          "bandwidth": 300,
          "price": 6308880
        },
        {
          "id": "adv.ci.8xlarge",
          "name": "adv.ci.8xlarge",
          "cpu": 32,
          "ram": 64,
          "storage": 250,
          "bandwidth": 300,
          "price": 12181260
        }
      ],
      "addons": [
        {
          "id": "cpu",
          "label": "vCPU",
          "unit": "vCPU",
          "price": 123000
        },
        {
          "id": "ram",
          "label": "RAM",
          "unit": "GB",
          "price": 123000
        },
        {
          "id": "volume",
          "label": "Data Volume",
          "unit": "GB",
          "price": 3000
        }
      ],
      "notes": [],
      "trial": {
        "days": 7,
        "planIds": [
          "adv.ci.large"
        ],
        "limit": "1 gói tại một thời điểm; 1 lần/khách hàng/tháng.",
        "reclaimDays": 5
      }
    },
    {
      "id": "ecr",
      "name": "Container Registry",
      "group": "kubernetes",
      "sourcePages": [
        25,
        26
      ],
      "columns": [],
      "discounts": [
        [
          6,
          3
        ],
        [
          12,
          5
        ],
        [
          24,
          7
        ]
      ],
      "kind": "unit",
      "minMonths": 1,
      "effectiveDate": "2025-10-01",
      "plans": [],
      "addons": [],
      "notes": [
        "Dịch vụ bổ sung của VNPT Kubernetes Service."
      ],
      "price": 2500,
      "minQuantity": 0,
      "trial": {
        "days": 7,
        "gb": 5,
        "limit": "1 gói tại một thời điểm; 1 lần/khách hàng/tháng.",
        "reclaimDays": 5
      }
    },
    {
      "id": "apm",
      "name": "Giám sát APM",
      "group": "kubernetes",
      "sourcePages": [
        27,
        28,
        29
      ],
      "columns": [
        [
          "ccu",
          "CCU"
        ],
        [
          "longStorage",
          "Lưu dài hạn (GB)"
        ],
        [
          "fastStorage",
          "Truy vấn nhanh (GB)"
        ],
        [
          "trace",
          "Trace (span/s)"
        ],
        [
          "logging",
          "Logging (MB/s)"
        ],
        [
          "metrics",
          "Metrics (sample/s)"
        ]
      ],
      "discounts": [
        [
          6,
          3
        ],
        [
          12,
          4
        ],
        [
          24,
          5
        ]
      ],
      "kind": "package",
      "minMonths": 1,
      "effectiveDate": "2026-03-01",
      "plans": [
        {
          "id": "apm00",
          "name": "APM00",
          "ccu": 2000,
          "longStorage": 80,
          "fastStorage": 80,
          "trace": 500,
          "logging": 2,
          "metrics": 5000,
          "price": 3900000
        },
        {
          "id": "apm01",
          "name": "APM01",
          "ccu": 2000,
          "longStorage": 200,
          "fastStorage": 200,
          "trace": 1000,
          "logging": 4,
          "metrics": 10000,
          "price": 5600000
        },
        {
          "id": "apm02",
          "name": "APM02",
          "ccu": 2000,
          "longStorage": 200,
          "fastStorage": 200,
          "trace": 2000,
          "logging": 8,
          "metrics": 15000,
          "price": 6500000
        },
        {
          "id": "apm03",
          "name": "APM03",
          "ccu": 2000,
          "longStorage": 200,
          "fastStorage": 200,
          "trace": 3000,
          "logging": 12,
          "metrics": 20000,
          "price": 7500000
        },
        {
          "id": "apm04",
          "name": "APM04",
          "ccu": 2000,
          "longStorage": 200,
          "fastStorage": 200,
          "trace": 4000,
          "logging": 16,
          "metrics": 25000,
          "price": 8700000
        },
        {
          "id": "apm05",
          "name": "APM05",
          "ccu": 4000,
          "longStorage": 200,
          "fastStorage": 200,
          "trace": 5000,
          "logging": 32,
          "metrics": 40000,
          "price": 10300000
        },
        {
          "id": "apm06",
          "name": "APM06",
          "ccu": 4000,
          "longStorage": 200,
          "fastStorage": 200,
          "trace": 6000,
          "logging": 48,
          "metrics": 50000,
          "price": 13200000
        },
        {
          "id": "apm07",
          "name": "APM07",
          "ccu": 4000,
          "longStorage": 200,
          "fastStorage": 200,
          "trace": 7000,
          "logging": 64,
          "metrics": 60000,
          "price": 16300000
        },
        {
          "id": "apm08",
          "name": "APM08",
          "ccu": 4000,
          "longStorage": 200,
          "fastStorage": 200,
          "trace": 8000,
          "logging": 80,
          "metrics": 70000,
          "price": 21200000
        },
        {
          "id": "apm09",
          "name": "APM09",
          "ccu": 8000,
          "longStorage": 200,
          "fastStorage": 200,
          "trace": 9000,
          "logging": 112,
          "metrics": 125000,
          "price": 25200000
        },
        {
          "id": "apm10",
          "name": "APM10",
          "ccu": 8000,
          "longStorage": 200,
          "fastStorage": 200,
          "trace": 10000,
          "logging": 144,
          "metrics": 150000,
          "price": 31700000
        }
      ],
      "addons": [
        {
          "id": "account",
          "label": "Tài khoản truy cập",
          "unit": "tài khoản",
          "price": 3500000
        },
        {
          "id": "long-storage",
          "label": "Lưu trữ dài hạn",
          "unit": "GB",
          "price": 3500
        },
        {
          "id": "fast-storage",
          "label": "Lưu trữ truy vấn nhanh",
          "unit": "GB",
          "price": 7000
        }
      ],
      "notes": [
        "Dịch vụ giám sát bổ sung của VNPT K8s: Trace, Logging và Metrics."
      ],
      "trial": {
        "days": 7,
        "planIds": [
          "apm00"
        ],
        "limit": "1 gói tại một thời điểm; 1 lần/khách hàng/tháng.",
        "reclaimDays": 5
      }
    },
    {
      "id": "mongodb",
      "name": "MongoDB",
      "group": "database",
      "sourcePages": [
        30,
        31
      ],
      "columns": [
        [
          "nodes",
          "Số node"
        ],
        [
          "cpu",
          "vCPU/node"
        ],
        [
          "ram",
          "RAM/node (GB)"
        ],
        [
          "storage",
          "SSD/node (GB)"
        ],
        [
          "ip",
          "IP"
        ],
        [
          "bandwidth",
          "TN (Mbps)"
        ]
      ],
      "discounts": [
        [
          6,
          3
        ],
        [
          12,
          5
        ],
        [
          24,
          7
        ]
      ],
      "kind": "package",
      "minMonths": 1,
      "effectiveDate": "2025-10-01",
      "plans": [
        {
          "id": "mongo.ci.large",
          "name": "mongo.ci.large",
          "nodes": 1,
          "cpu": 2,
          "ram": 4,
          "storage": 20,
          "ip": 1,
          "bandwidth": 300,
          "price": 498400
        },
        {
          "id": "mongo.ci.large-3n",
          "name": "mongo.ci.large-3n",
          "nodes": 3,
          "cpu": 2,
          "ram": 4,
          "storage": 100,
          "ip": 3,
          "bandwidth": 300,
          "price": 2234400
        },
        {
          "id": "mongo.ci.2xlarge-3n",
          "name": "mongo.ci.2xlarge-3n",
          "nodes": 3,
          "cpu": 8,
          "ram": 16,
          "storage": 200,
          "ip": 3,
          "bandwidth": 300,
          "price": 7315200
        },
        {
          "id": "mongo.ci.8xlarge-3n",
          "name": "mongo.ci.8xlarge-3n",
          "nodes": 3,
          "cpu": 32,
          "ram": 64,
          "storage": 500,
          "ip": 3,
          "bandwidth": 300,
          "price": 26536200
        },
        {
          "id": "mongo.mi.large-3n",
          "name": "mongo.mi.large-3n",
          "nodes": 3,
          "cpu": 2,
          "ram": 8,
          "storage": 150,
          "ip": 3,
          "bandwidth": 300,
          "price": 3601500
        },
        {
          "id": "mongo.mi.2xlarge-3n",
          "name": "mongo.mi.2xlarge-3n",
          "nodes": 3,
          "cpu": 8,
          "ram": 32,
          "storage": 350,
          "ip": 3,
          "bandwidth": 300,
          "price": 12312000
        },
        {
          "id": "mongo.ri.large-3n",
          "name": "mongo.ri.large-3n",
          "nodes": 3,
          "cpu": 2,
          "ram": 16,
          "storage": 200,
          "ip": 3,
          "bandwidth": 300,
          "price": 5846400
        },
        {
          "id": "mongo.ri.2xlarge-3n",
          "name": "mongo.ri.2xlarge-3n",
          "nodes": 3,
          "cpu": 8,
          "ram": 64,
          "storage": 500,
          "ip": 3,
          "bandwidth": 300,
          "price": 20783400
        },
        {
          "id": "mongo.ci.2xlarge",
          "name": "mongo.ci.2xlarge",
          "nodes": 1,
          "cpu": 8,
          "ram": 16,
          "storage": 200,
          "ip": 1,
          "bandwidth": 300,
          "price": 2438400
        },
        {
          "id": "mongo.ci.8xlarge",
          "name": "mongo.ci.8xlarge",
          "nodes": 1,
          "cpu": 32,
          "ram": 64,
          "storage": 500,
          "ip": 1,
          "bandwidth": 300,
          "price": 8845400
        },
        {
          "id": "mongo.mi.large",
          "name": "mongo.mi.large",
          "nodes": 1,
          "cpu": 2,
          "ram": 8,
          "storage": 150,
          "ip": 1,
          "bandwidth": 300,
          "price": 1200500
        },
        {
          "id": "mongo.mi.2xlarge",
          "name": "mongo.mi.2xlarge",
          "nodes": 1,
          "cpu": 8,
          "ram": 32,
          "storage": 350,
          "ip": 1,
          "bandwidth": 300,
          "price": 4104000
        },
        {
          "id": "mongo.ri.large",
          "name": "mongo.ri.large",
          "nodes": 1,
          "cpu": 2,
          "ram": 16,
          "storage": 200,
          "ip": 1,
          "bandwidth": 300,
          "price": 1948800
        },
        {
          "id": "mongo.ri.2xlarge",
          "name": "mongo.ri.2xlarge",
          "nodes": 1,
          "cpu": 8,
          "ram": 64,
          "storage": 500,
          "ip": 1,
          "bandwidth": 300,
          "price": 6927800
        }
      ],
      "addons": [
        {
          "id": "cpu",
          "label": "vCPU bổ sung",
          "unit": "vCPU",
          "price": 85000
        },
        {
          "id": "ram",
          "label": "RAM bổ sung",
          "unit": "GB",
          "price": 85000
        },
        {
          "id": "storage",
          "label": "Storage bổ sung",
          "unit": "GB",
          "price": 2500
        }
      ],
      "notes": [
        "CPU, RAM, Storage hiển thị theo từng node; giá gói đã gồm toàn bộ node trong cấu hình.",
        "Tài nguyên bổ sung nhập tổng số lượng cần mua cho cả cấu hình."
      ],
      "trial": {
        "days": 7,
        "planIds": [
          "mongo.ci.large"
        ],
        "limit": "1 gói tại một thời điểm; 1 lần/khách hàng/tháng.",
        "reclaimDays": 5
      }
    },
    {
      "id": "redis",
      "name": "Redis",
      "group": "database",
      "sourcePages": [
        32,
        33
      ],
      "columns": [
        [
          "nodes",
          "Số node"
        ],
        [
          "cpu",
          "vCPU/node"
        ],
        [
          "ram",
          "RAM/node (GB)"
        ],
        [
          "storage",
          "SSD/node (GB)"
        ],
        [
          "ip",
          "IP"
        ],
        [
          "bandwidth",
          "TN (Mbps)"
        ]
      ],
      "discounts": [
        [
          6,
          3
        ],
        [
          12,
          5
        ],
        [
          24,
          7
        ]
      ],
      "kind": "package",
      "minMonths": 1,
      "effectiveDate": "2026-01-01",
      "plans": [
        {
          "id": "redis.ci.large",
          "name": "redis.ci.large",
          "nodes": 1,
          "cpu": 2,
          "ram": 4,
          "storage": 20,
          "ip": 1,
          "bandwidth": 300,
          "price": 498400
        },
        {
          "id": "redis.ci.2xlarge",
          "name": "redis.ci.2xlarge",
          "nodes": 1,
          "cpu": 8,
          "ram": 16,
          "storage": 200,
          "ip": 1,
          "bandwidth": 300,
          "price": 2438400
        },
        {
          "id": "redis.ci.8xlarge",
          "name": "redis.ci.8xlarge",
          "nodes": 1,
          "cpu": 32,
          "ram": 64,
          "storage": 500,
          "ip": 1,
          "bandwidth": 300,
          "price": 8845400
        },
        {
          "id": "redis.mi.large",
          "name": "redis.mi.large",
          "nodes": 1,
          "cpu": 2,
          "ram": 8,
          "storage": 150,
          "ip": 1,
          "bandwidth": 300,
          "price": 1200500
        },
        {
          "id": "redis.mi.2xlarge",
          "name": "redis.mi.2xlarge",
          "nodes": 1,
          "cpu": 8,
          "ram": 32,
          "storage": 350,
          "ip": 1,
          "bandwidth": 300,
          "price": 4104000
        },
        {
          "id": "redis.ri.large",
          "name": "redis.ri.large",
          "nodes": 1,
          "cpu": 2,
          "ram": 16,
          "storage": 200,
          "ip": 1,
          "bandwidth": 300,
          "price": 1948800
        },
        {
          "id": "redis.ri.2xlarge",
          "name": "redis.ri.2xlarge",
          "nodes": 1,
          "cpu": 8,
          "ram": 64,
          "storage": 500,
          "ip": 1,
          "bandwidth": 300,
          "price": 6927800
        }
      ],
      "addons": [
        {
          "id": "cpu",
          "label": "vCPU bổ sung",
          "unit": "vCPU",
          "price": 85000
        },
        {
          "id": "ram",
          "label": "RAM bổ sung",
          "unit": "GB",
          "price": 85000
        },
        {
          "id": "storage",
          "label": "Storage bổ sung",
          "unit": "GB",
          "price": 2500
        }
      ],
      "notes": [
        "CPU, RAM, Storage hiển thị theo từng node; giá gói đã gồm toàn bộ node trong cấu hình.",
        "Tài nguyên bổ sung nhập tổng số lượng cần mua cho cả cấu hình."
      ],
      "trial": {
        "days": 7,
        "planIds": [
          "redis.ci.large"
        ],
        "limit": "1 gói tại một thời điểm; 1 lần/khách hàng/tháng.",
        "reclaimDays": 5
      }
    },
    {
      "id": "postgresql",
      "name": "PostgreSQL",
      "group": "database",
      "sourcePages": [
        34,
        35
      ],
      "columns": [
        [
          "nodes",
          "Số node"
        ],
        [
          "cpu",
          "vCPU/node"
        ],
        [
          "ram",
          "RAM/node (GB)"
        ],
        [
          "storage",
          "SSD/node (GB)"
        ],
        [
          "ip",
          "IP"
        ],
        [
          "bandwidth",
          "TN (Mbps)"
        ]
      ],
      "discounts": [
        [
          6,
          3
        ],
        [
          12,
          5
        ],
        [
          24,
          7
        ]
      ],
      "kind": "package",
      "minMonths": 1,
      "effectiveDate": "2026-01-01",
      "plans": [
        {
          "id": "postgre.ci.large",
          "name": "postgre.ci.large",
          "nodes": 1,
          "cpu": 2,
          "ram": 4,
          "storage": 20,
          "ip": 1,
          "bandwidth": 300,
          "price": 498400
        },
        {
          "id": "postgre.ci.2xlarge",
          "name": "postgre.ci.2xlarge",
          "nodes": 1,
          "cpu": 8,
          "ram": 16,
          "storage": 200,
          "ip": 1,
          "bandwidth": 300,
          "price": 2438400
        },
        {
          "id": "postgre.ci.8xlarge",
          "name": "postgre.ci.8xlarge",
          "nodes": 1,
          "cpu": 32,
          "ram": 64,
          "storage": 500,
          "ip": 1,
          "bandwidth": 300,
          "price": 8845400
        },
        {
          "id": "postgre.mi.large",
          "name": "postgre.mi.large",
          "nodes": 1,
          "cpu": 2,
          "ram": 8,
          "storage": 150,
          "ip": 1,
          "bandwidth": 300,
          "price": 1200500
        },
        {
          "id": "postgre.mi.2xlarge",
          "name": "postgre.mi.2xlarge",
          "nodes": 1,
          "cpu": 8,
          "ram": 32,
          "storage": 350,
          "ip": 1,
          "bandwidth": 300,
          "price": 4104000
        },
        {
          "id": "postgre.ri.large",
          "name": "postgre.ri.large",
          "nodes": 1,
          "cpu": 2,
          "ram": 16,
          "storage": 200,
          "ip": 1,
          "bandwidth": 300,
          "price": 1948800
        },
        {
          "id": "postgre.ri.2xlarge",
          "name": "postgre.ri.2xlarge",
          "nodes": 1,
          "cpu": 8,
          "ram": 64,
          "storage": 500,
          "ip": 1,
          "bandwidth": 300,
          "price": 6927800
        }
      ],
      "addons": [
        {
          "id": "cpu",
          "label": "vCPU bổ sung",
          "unit": "vCPU",
          "price": 85000
        },
        {
          "id": "ram",
          "label": "RAM bổ sung",
          "unit": "GB",
          "price": 85000
        },
        {
          "id": "storage",
          "label": "Storage bổ sung",
          "unit": "GB",
          "price": 2500
        }
      ],
      "notes": [
        "CPU, RAM, Storage hiển thị theo từng node; giá gói đã gồm toàn bộ node trong cấu hình.",
        "Tài nguyên bổ sung nhập tổng số lượng cần mua cho cả cấu hình."
      ],
      "trial": {
        "days": 7,
        "planIds": [
          "postgre.ci.large"
        ],
        "limit": "1 gói tại một thời điểm; 1 lần/khách hàng/tháng.",
        "reclaimDays": 5
      }
    },
    {
      "id": "mysql",
      "name": "MySQL",
      "group": "database",
      "sourcePages": [
        36,
        37
      ],
      "columns": [
        [
          "nodes",
          "Số node"
        ],
        [
          "cpu",
          "vCPU/node"
        ],
        [
          "ram",
          "RAM/node (GB)"
        ],
        [
          "storage",
          "SSD/node (GB)"
        ],
        [
          "ip",
          "IP"
        ],
        [
          "bandwidth",
          "TN (Mbps)"
        ]
      ],
      "discounts": [
        [
          6,
          3
        ],
        [
          12,
          5
        ],
        [
          24,
          7
        ]
      ],
      "kind": "package",
      "minMonths": 1,
      "effectiveDate": "2026-01-01",
      "plans": [
        {
          "id": "mysql.ci.large",
          "name": "mysql.ci.large",
          "nodes": 1,
          "cpu": 2,
          "ram": 4,
          "storage": 20,
          "ip": 1,
          "bandwidth": 300,
          "price": 498400
        },
        {
          "id": "mysql.ci.2xlarge",
          "name": "mysql.ci.2xlarge",
          "nodes": 1,
          "cpu": 8,
          "ram": 16,
          "storage": 200,
          "ip": 1,
          "bandwidth": 300,
          "price": 2438400
        },
        {
          "id": "mysql.ci.8xlarge",
          "name": "mysql.ci.8xlarge",
          "nodes": 1,
          "cpu": 32,
          "ram": 64,
          "storage": 500,
          "ip": 1,
          "bandwidth": 300,
          "price": 8845400
        },
        {
          "id": "mysql.mi.large",
          "name": "mysql.mi.large",
          "nodes": 1,
          "cpu": 2,
          "ram": 8,
          "storage": 150,
          "ip": 1,
          "bandwidth": 300,
          "price": 1200500
        },
        {
          "id": "mysql.mi.2xlarge",
          "name": "mysql.mi.2xlarge",
          "nodes": 1,
          "cpu": 8,
          "ram": 32,
          "storage": 350,
          "ip": 1,
          "bandwidth": 300,
          "price": 4104000
        },
        {
          "id": "mysql.ri.large",
          "name": "mysql.ri.large",
          "nodes": 1,
          "cpu": 2,
          "ram": 16,
          "storage": 200,
          "ip": 1,
          "bandwidth": 300,
          "price": 1948800
        },
        {
          "id": "mysql.ri.2xlarge",
          "name": "mysql.ri.2xlarge",
          "nodes": 1,
          "cpu": 8,
          "ram": 64,
          "storage": 500,
          "ip": 1,
          "bandwidth": 300,
          "price": 6927800
        }
      ],
      "addons": [
        {
          "id": "cpu",
          "label": "vCPU bổ sung",
          "unit": "vCPU",
          "price": 85000
        },
        {
          "id": "ram",
          "label": "RAM bổ sung",
          "unit": "GB",
          "price": 85000
        },
        {
          "id": "storage",
          "label": "Storage bổ sung",
          "unit": "GB",
          "price": 2500
        }
      ],
      "notes": [
        "CPU, RAM, Storage hiển thị theo từng node; giá gói đã gồm toàn bộ node trong cấu hình.",
        "Tài nguyên bổ sung nhập tổng số lượng cần mua cho cả cấu hình."
      ],
      "trial": {
        "days": 7,
        "planIds": [
          "mysql.ci.large"
        ],
        "limit": "1 gói tại một thời điểm; 1 lần/khách hàng/tháng.",
        "reclaimDays": 5
      }
    },
    {
      "id": "opensearch",
      "name": "OpenSearch",
      "group": "database",
      "sourcePages": [
        38,
        39
      ],
      "columns": [
        [
          "nodes",
          "Số node"
        ],
        [
          "cpu",
          "vCPU/node"
        ],
        [
          "ram",
          "RAM/node (GB)"
        ],
        [
          "storage",
          "SSD/node (GB)"
        ],
        [
          "ip",
          "IP"
        ],
        [
          "bandwidth",
          "TN (Mbps)"
        ]
      ],
      "discounts": [
        [
          6,
          3
        ],
        [
          12,
          5
        ],
        [
          24,
          7
        ]
      ],
      "kind": "package",
      "minMonths": 1,
      "effectiveDate": "2026-01-01",
      "plans": [
        {
          "id": "opensearch.ci.large",
          "name": "opensearch.ci.large",
          "nodes": 1,
          "cpu": 2,
          "ram": 4,
          "storage": 20,
          "ip": 1,
          "bandwidth": 300,
          "price": 498400
        },
        {
          "id": "opensearch.ci.2xlarge",
          "name": "opensearch.ci.2xlarge",
          "nodes": 1,
          "cpu": 8,
          "ram": 16,
          "storage": 200,
          "ip": 1,
          "bandwidth": 300,
          "price": 2438400
        },
        {
          "id": "opensearch.ci.8xlarge",
          "name": "opensearch.ci.8xlarge",
          "nodes": 1,
          "cpu": 32,
          "ram": 64,
          "storage": 500,
          "ip": 1,
          "bandwidth": 300,
          "price": 8845400
        },
        {
          "id": "opensearch.mi.large",
          "name": "opensearch.mi.large",
          "nodes": 1,
          "cpu": 2,
          "ram": 8,
          "storage": 150,
          "ip": 1,
          "bandwidth": 300,
          "price": 1200500
        },
        {
          "id": "opensearch.mi.2xlarge",
          "name": "opensearch.mi.2xlarge",
          "nodes": 1,
          "cpu": 8,
          "ram": 32,
          "storage": 350,
          "ip": 1,
          "bandwidth": 300,
          "price": 4104000
        },
        {
          "id": "opensearch.ri.large",
          "name": "opensearch.ri.large",
          "nodes": 1,
          "cpu": 2,
          "ram": 16,
          "storage": 200,
          "ip": 1,
          "bandwidth": 300,
          "price": 1948800
        },
        {
          "id": "opensearch.ri.2xlarge",
          "name": "opensearch.ri.2xlarge",
          "nodes": 1,
          "cpu": 8,
          "ram": 64,
          "storage": 500,
          "ip": 1,
          "bandwidth": 300,
          "price": 6927800
        }
      ],
      "addons": [
        {
          "id": "cpu",
          "label": "vCPU bổ sung",
          "unit": "vCPU",
          "price": 85000
        },
        {
          "id": "ram",
          "label": "RAM bổ sung",
          "unit": "GB",
          "price": 85000
        },
        {
          "id": "storage",
          "label": "Storage bổ sung",
          "unit": "GB",
          "price": 2500
        }
      ],
      "notes": [
        "CPU, RAM, Storage hiển thị theo từng node; giá gói đã gồm toàn bộ node trong cấu hình.",
        "Tài nguyên bổ sung nhập tổng số lượng cần mua cho cả cấu hình."
      ],
      "trial": {
        "days": 7,
        "planIds": [
          "opensearch.ci.large"
        ],
        "limit": "1 gói tại một thời điểm; 1 lần/khách hàng/tháng.",
        "reclaimDays": 5
      }
    },
    {
      "id": "kafka",
      "name": "Kafka",
      "group": "kafka",
      "sourcePages": [
        40,
        41
      ],
      "columns": [
        [
          "nodes",
          "Số broker"
        ],
        [
          "cpu",
          "vCPU/broker"
        ],
        [
          "ram",
          "RAM/broker (GB)"
        ],
        [
          "storage",
          "SSD/broker (GB)"
        ],
        [
          "ip",
          "IP"
        ],
        [
          "bandwidth",
          "TN (Mbps)"
        ]
      ],
      "discounts": [
        [
          6,
          3
        ],
        [
          12,
          5
        ],
        [
          24,
          7
        ]
      ],
      "kind": "package",
      "minMonths": 1,
      "effectiveDate": null,
      "plans": [
        {
          "id": "kafka.ci.large",
          "name": "kafka.ci.large",
          "nodes": 1,
          "cpu": 2,
          "ram": 4,
          "storage": 20,
          "ip": 1,
          "bandwidth": 300,
          "price": 498400
        },
        {
          "id": "kafka.ci.large-3n",
          "name": "kafka.ci.large-3n",
          "nodes": 3,
          "cpu": 2,
          "ram": 4,
          "storage": 100,
          "ip": 3,
          "bandwidth": 300,
          "price": 2234400
        },
        {
          "id": "kafka.ci.2xlarge-3n",
          "name": "kafka.ci.2xlarge-3n",
          "nodes": 3,
          "cpu": 8,
          "ram": 16,
          "storage": 150,
          "ip": 3,
          "bandwidth": 300,
          "price": 6955200
        },
        {
          "id": "kafka.ci.8xlarge-3n",
          "name": "kafka.ci.8xlarge-3n",
          "nodes": 3,
          "cpu": 32,
          "ram": 64,
          "storage": 250,
          "ip": 3,
          "bandwidth": 300,
          "price": 24773700
        },
        {
          "id": "kafka.mi.large-3n",
          "name": "kafka.mi.large-3n",
          "nodes": 3,
          "cpu": 2,
          "ram": 8,
          "storage": 100,
          "ip": 3,
          "bandwidth": 300,
          "price": 3234000
        },
        {
          "id": "kafka.mi.2xlarge-3n",
          "name": "kafka.mi.2xlarge-3n",
          "nodes": 3,
          "cpu": 8,
          "ram": 32,
          "storage": 200,
          "ip": 3,
          "bandwidth": 300,
          "price": 11232000
        },
        {
          "id": "kafka.ri.large-3n",
          "name": "kafka.ri.large-3n",
          "nodes": 3,
          "cpu": 2,
          "ram": 16,
          "storage": 150,
          "ip": 3,
          "bandwidth": 300,
          "price": 5486400
        },
        {
          "id": "kafka.ri.2xlarge-3n",
          "name": "kafka.ri.2xlarge-3n",
          "nodes": 3,
          "cpu": 8,
          "ram": 64,
          "storage": 250,
          "ip": 3,
          "bandwidth": 300,
          "price": 19020900
        },
        {
          "id": "kafka.ci.2xlarge",
          "name": "kafka.ci.2xlarge",
          "nodes": 1,
          "cpu": 8,
          "ram": 16,
          "storage": 150,
          "ip": 1,
          "bandwidth": 300,
          "price": 2318400
        },
        {
          "id": "kafka.ci.8xlarge",
          "name": "kafka.ci.8xlarge",
          "nodes": 1,
          "cpu": 32,
          "ram": 64,
          "storage": 250,
          "ip": 1,
          "bandwidth": 300,
          "price": 8257900
        },
        {
          "id": "kafka.mi.large",
          "name": "kafka.mi.large",
          "nodes": 1,
          "cpu": 2,
          "ram": 8,
          "storage": 100,
          "ip": 1,
          "bandwidth": 300,
          "price": 1078000
        },
        {
          "id": "kafka.mi.2xlarge",
          "name": "kafka.mi.2xlarge",
          "nodes": 1,
          "cpu": 8,
          "ram": 32,
          "storage": 200,
          "ip": 1,
          "bandwidth": 300,
          "price": 3744000
        },
        {
          "id": "kafka.ri.large",
          "name": "kafka.ri.large",
          "nodes": 1,
          "cpu": 2,
          "ram": 16,
          "storage": 150,
          "ip": 1,
          "bandwidth": 300,
          "price": 1828800
        },
        {
          "id": "kafka.ri.2xlarge",
          "name": "kafka.ri.2xlarge",
          "nodes": 1,
          "cpu": 8,
          "ram": 64,
          "storage": 250,
          "ip": 1,
          "bandwidth": 300,
          "price": 6340300
        }
      ],
      "addons": [
        {
          "id": "cpu",
          "label": "vCPU bổ sung",
          "unit": "vCPU",
          "price": 85000
        },
        {
          "id": "ram",
          "label": "RAM bổ sung",
          "unit": "GB",
          "price": 85000
        },
        {
          "id": "storage",
          "label": "Storage bổ sung",
          "unit": "GB",
          "price": 2500
        }
      ],
      "notes": [
        "CPU, RAM, Storage hiển thị theo từng broker; giá gói đã gồm toàn bộ broker trong cấu hình.",
        "Tài nguyên bổ sung nhập tổng số lượng cần mua cho cả cấu hình."
      ],
      "trial": {
        "days": 7,
        "planIds": [
          "kafka.ci.large"
        ],
        "limit": "1 gói tại một thời điểm; 1 lần/khách hàng/tháng.",
        "reclaimDays": 5
      }
    }
  ]
};
