import { db } from '../db/index.ts';
import {
  genvarAgriMachineryProjects,
  genvarElectronicsDesigns,
  genvarEnergyProjects,
  genvarEngineeringCollaborations,
  genvarEngineeringCourses,
  genvarEngineeringDocuments,
  genvarEngineeringMarketplace,
  genvarEngineeringProjects,
  genvarFutureTechnologyProjects,
  genvarInventions,
  genvarMachineCatalog,
  genvarMaterialCatalog,
  genvarMedicalTechnologyProjects,
  genvarRoboticsProjects,
  genvarSatelliteProjects,
  genvarSmartCityProjects,
  genvarSpacecraftProjects,
  genvarVehicleDesigns,
} from '../db/schema.ts';

export async function seedEngineeringAndFutureTech(): Promise<void> {
  // 1. Vehicles (Mobil, Motor, Bus, Kereta, Pesawat, Kapal)
  const existingVehicles = await db.select().from(genvarVehicleDesigns).limit(1);
  if (!existingVehicles.length) {
    await db.insert(genvarVehicleDesigns).values([
      {
        slug: 'genvar-ev-nusantara-sedan',
        vehicleGroup: 'Mobil',
        subType: 'Mobil Listrik (EV)',
        name: 'GENVAR E-Nusantara Sedan Concept',
        powertrain: 'Dual Permanent Magnet Synchronous Motor (AWD)',
        batteryKwh: 82,
        motorKw: 220,
        rangeKm: 495,
        topSpeedKmh: 210,
        payloadKg: 480,
        massKg: 1890,
        dragCoeff: 0.22,
        zeroEmissionCapable: true,
        statusLabel: 'Digital Concept / Simulation',
        modelPreset: 'car',
        specsJson: { chargingDcKw: 150, zeroTo100Sec: 5.1, seats: 5, wheelBaseMm: 2890 },
      },
      {
        slug: 'genvar-solar-assist-urban-ev',
        vehicleGroup: 'Mobil',
        subType: 'Mobil Tenaga Surya (Solar-Assisted)',
        name: 'GENVAR Surya-MPV Solar-Assisted EV',
        powertrain: 'Single Front EV Motor + 420W Roof PV Trickle Array',
        batteryKwh: 64,
        motorKw: 135,
        rangeKm: 410,
        topSpeedKmh: 165,
        payloadKg: 620,
        massKg: 1760,
        dragCoeff: 0.27,
        zeroEmissionCapable: true,
        statusLabel: 'Digital Concept / Simulation',
        modelPreset: 'car',
        specsJson: { solarYieldKmDay: '12-18 km tambahan di bawah iradiasi optimal', seats: 7 },
      },
      {
        slug: 'genvar-ev-sport-moto',
        vehicleGroup: 'Motor',
        subType: 'Motor Listrik',
        name: 'GENVAR Volt-R2 Electric Commuter',
        powertrain: 'Mid-Drive Brushless DC + Swappable LFP Pack',
        batteryKwh: 4.8,
        motorKw: 9.5,
        rangeKm: 135,
        topSpeedKmh: 108,
        payloadKg: 170,
        massKg: 122,
        dragCoeff: 0.44,
        zeroEmissionCapable: true,
        statusLabel: 'Digital Concept / Simulation',
        modelPreset: 'ev_motor',
        specsJson: { chargeTimeHrs: 2.5, regenBraking: true },
      },
      {
        slug: 'genvar-electric-city-bus',
        vehicleGroup: 'Bus',
        subType: 'Bus Listrik Kota',
        name: 'GENVAR TransMetro 12m E-Bus',
        powertrain: 'Central Traction Motor + 324 kWh LFP Roof Pack',
        batteryKwh: 324,
        motorKw: 250,
        rangeKm: 310,
        topSpeedKmh: 85,
        payloadKg: 6200,
        massKg: 13400,
        dragCoeff: 0.58,
        zeroEmissionCapable: true,
        statusLabel: 'Digital Concept / Simulation',
        modelPreset: 'car',
        specsJson: { passengerCapacity: 72, floorType: 'Low-Entry ADA Accessible' },
      },
      {
        slug: 'genvar-highspeed-emu-rail',
        vehicleGroup: 'Kereta',
        subType: 'Kereta Cepat Listrik (EMU)',
        name: 'GENVAR Nusantara High-Speed EMU Concept',
        powertrain: '25kV AC Overhead Catenary + Distributed Traction Inverters',
        batteryKwh: 0,
        motorKw: 9600,
        rangeKm: 1200,
        topSpeedKmh: 320,
        payloadKg: 58000,
        massKg: 410000,
        dragCoeff: 0.19,
        zeroEmissionCapable: true,
        statusLabel: 'Engineering Conceptual Study',
        modelPreset: 'car',
        specsJson: { carsCount: 8, regenGridFeedbackPct: 24 },
      },
      {
        slug: 'genvar-electric-commuter-aircraft',
        vehicleGroup: 'Pesawat',
        subType: 'Pesawat Listrik Regional',
        name: 'GENVAR AeroE-9 Regional Commuter Concept',
        powertrain: 'Twin Distributed Electric Propulsors (Li-S / High-Density Pack)',
        batteryKwh: 520,
        motorKw: 750,
        rangeKm: 420,
        topSpeedKmh: 370,
        payloadKg: 1100,
        massKg: 4300,
        dragCoeff: 0.032,
        zeroEmissionCapable: true,
        statusLabel: 'Aerodynamic Digital Concept (Unflown)',
        modelPreset: 'rocket_civil',
        specsJson: { seats: 9, cruiseAltFt: 12000 },
      },
      {
        slug: 'genvar-electric-harbor-ferry',
        vehicleGroup: 'Kapal',
        subType: 'Kapal Penumpang Listrik',
        name: 'GENVAR Maritim E-Ferry 40m',
        powertrain: 'Twin Azimuth Electric Pods + 1.4 MWh Marine LFP Bank',
        batteryKwh: 1400,
        motorKw: 900,
        rangeKm: 110,
        topSpeedKmh: 42,
        payloadKg: 35000,
        massKg: 210000,
        dragCoeff: 0.34,
        zeroEmissionCapable: true,
        statusLabel: 'Digital Hydrodynamic Concept',
        modelPreset: 'car',
        specsJson: { passengers: 220, shoreChargingMw: 1.5 },
      },
    ]);
  }

  // 2. Machine Factory (14 Kategori)
  const existingMachines = await db.select().from(genvarMachineCatalog).limit(1);
  if (!existingMachines.length) {
    await db.insert(genvarMachineCatalog).values([
      {
        slug: 'machine-cnc-5axis',
        category: 'Mesin CNC & Pemotongan',
        name: 'GENVAR MillPro 5-Axis CNC Machining Center',
        functionSummary: 'Pemrosesan presisi komponen logam & komposit hingga toleransi ±0.01 mm.',
        primaryMaterials: 'Cast Meehanite Iron, Hardened Steel Linear Rails, Carbide Spindle',
        powerKw: 18.5,
        estCostIdr: 420000000,
        maintenanceInterval: 'Pelumasan harian & kalibrasi laser tiap 1.000 jam',
        safetyStandard: 'ISO 16090-1 Full Enclosure + Safety Interlock',
        componentsJson: ['18.5 kW High-Torque Spindle', '5-Axis Servo Trunnion', 'Automatic Tool Changer (24 Slot)', 'Coolant Filtration Unit'],
      },
      {
        slug: 'machine-agri-grain-dryer',
        category: 'Mesin Pertanian',
        name: 'GENVAR AgroDry Rotary Paddy & Corn Dryer',
        functionSummary: 'Pengeringan biji-bijian pascapanen dengan kontrol suhu otomatis berbasis sensor kelembapan.',
        primaryMaterials: 'SUS304 Stainless Chamber, Mild Steel Frame, Heat Exchanger',
        powerKw: 7.5,
        estCostIdr: 68000000,
        maintenanceInterval: 'Pembersihan ruang bakar & blower tiap 200 jam',
        safetyStandard: 'Over-Temp Cutout + Spark Arrestor',
        componentsJson: ['Centrifugal Blower', 'Moisture Probe Array', 'Biomass/Electric Heat Exchanger', 'PLC Temperature Controller'],
      },
      {
        slug: 'machine-food-extruder',
        category: 'Mesin Pengolahan Makanan',
        name: 'GENVAR NutriLine Twin-Screw Food Extruder',
        functionSummary: 'Pencetakan & pemasakan higienis produk pangan olahan berstandar food-grade.',
        primaryMaterials: 'Food-Grade SUS316L Stainless Steel, Nitrided Alloy Screws',
        powerKw: 22.0,
        estCostIdr: 185000000,
        maintenanceInterval: 'Sanitasi CIP harian & inspeksi gearbox tiap 500 jam',
        safetyStandard: 'EHEDG / GMP Food Contact & E-Stop Loop',
        componentsJson: ['Twin Intermeshing Screws', '3-Zone Barrel Heater', 'Rotary Die Cutter', 'VFD Main Drive'],
      },
      {
        slug: 'machine-packaging-servo',
        category: 'Mesin Pengemasan',
        name: 'GENVAR PackFlow Vertical Form-Fill-Seal',
        functionSummary: 'Penimbangan multi-head, pengisian, penyegelan panas, dan cetak kode tanggal otomatis.',
        primaryMaterials: 'SUS304 Body, Anodized Aluminum Frame, PTFE Jaw Seal',
        powerKw: 4.2,
        estCostIdr: 95000000,
        maintenanceInterval: 'Inspeksi seal jaw & sabuk tarik tiap 300 jam',
        safetyStandard: 'Light Curtain + Thermal Guarding',
        componentsJson: ['10-Head Load Cell Weigher', 'Servo Film Puller', 'PID Heat Sealing Jaw', 'Thermal Inkjet Coder'],
      },
      {
        slug: 'machine-recycling-shredder',
        category: 'Mesin Daur Ulang',
        name: 'GENVAR EcoShred Twin-Shaft Polymer Shredder',
        functionSummary: 'Pencacahan limbah plastik PET/HDPE menjadi serpihan siap cuci dan peletisasi.',
        primaryMaterials: 'D2 Tool Steel Blades, Heavy Welded Q345 Frame',
        powerKw: 30.0,
        estCostIdr: 160000000,
        maintenanceInterval: 'Pengasahan & pemeriksaan torsi pisau tiap 400 jam',
        safetyStandard: 'Auto-Reverse Overload & Hopper Safety Hood',
        componentsJson: ['Twin Hexagonal Shafts', 'Planetary Reducer', 'Auto-Reverse PLC', 'Discharge Mesh Screen'],
      },
      {
        slug: 'machine-water-ro-purifier',
        category: 'Mesin Pengolahan Air',
        name: 'GENVAR AquaPure Modular RO 5000 LPH',
        functionSummary: 'Filtrasi multi-tahap (pasir, karbon, UF, Reverse Osmosis) dengan monitoring TDS real-time.',
        primaryMaterials: 'FRP Pressure Vessels, SS316 High-Pressure Piping, TFC Membrane',
        powerKw: 6.5,
        estCostIdr: 115000000,
        maintenanceInterval: 'Backwash mingguan & CIP membran tiap 3 bulan',
        safetyStandard: 'Low-Pressure Pump Dry-Run Protection',
        componentsJson: ['Multi-Media Filter', 'High-Pressure Booster Pump', '8040 RO Membrane Array', 'Inline TDS & Flow Telemetry'],
      },
      {
        slug: 'machine-textile-loom',
        category: 'Mesin Tekstil',
        name: 'GENVAR TexWeave Air-Jet Jacquard Loom',
        functionSummary: 'Tenun kain berkecepatan tinggi dengan deteksi benang putus optik otomatis.',
        primaryMaterials: 'Ductile Iron Side Frames, Carbon Fiber Reed',
        powerKw: 5.0,
        estCostIdr: 230000000,
        maintenanceInterval: 'Pembersihan nosel udara & sensor optik tiap 250 jam',
        safetyStandard: 'ISO 11111 Textile Machinery Safety',
        componentsJson: ['Electronic Jacquard Head', 'Air-Jet Main & Relay Nozzles', 'Optical Weft Sensor', 'Servo Let-Off'],
      },
      {
        slug: 'machine-printing-uv-flatbed',
        category: 'Mesin Percetakan',
        name: 'GENVAR PrintPro Industrial UV Flatbed 2513',
        functionSummary: 'Cetak presisi resolusi tinggi pada akrilik, kayu, logam, dan panel kemasan.',
        primaryMaterials: 'CNC Aluminum Vacuum Bed, Dual Linear Guideways',
        powerKw: 4.8,
        estCostIdr: 275000000,
        maintenanceInterval: 'Pembersihan printhead & filter tinta mingguan',
        safetyStandard: 'UV-C Light Shielding + Fume Extraction Port',
        componentsJson: ['Industrial Piezo Printheads', 'Water-Cooled UV LED Lamps', 'Zoned Vacuum Table', 'Negative Pressure Ink System'],
      },
      {
        slug: 'machine-construction-mixer',
        category: 'Mesin Konstruksi',
        name: 'GENVAR BuildMix Planetary Concrete Batcher',
        functionSummary: 'Pencampuran beton presisi dengan sel beban digital untuk mutu struktur konsisten.',
        primaryMaterials: 'Hardox 450 Wear Liners, Structural H-Beam Frame',
        powerKw: 37.0,
        estCostIdr: 310000000,
        maintenanceInterval: 'Pembersihan drum harian & cek liner tiap 600 jam',
        safetyStandard: 'Lockout-Tagout Maintenance Hatch Switch',
        componentsJson: ['Planetary Mixing Blades', 'Aggregate Load Cells', 'Water Flow Meter', 'Hydraulic Discharge Gate'],
      },
      {
        slug: 'machine-energy-biogas-chp',
        category: 'Mesin Energi',
        name: 'GENVAR MicroCHP Clean Gas Generator 50 kW',
        functionSummary: 'Kogenerasi listrik dan panas limbah dari biogas terolah dengan penukar panas ganda.',
        primaryMaterials: 'Cast Iron Engine Block, SS316 Heat Exchanger',
        powerKw: 50.0,
        estCostIdr: 340000000,
        maintenanceInterval: 'Servis oli & filter gas tiap 500 jam',
        safetyStandard: 'Gas Leak Detector + Grid Anti-Islanding Relay',
        componentsJson: ['Biogas Scrubber & Dryer', 'Synchronous Alternator', 'Plate Heat Exchanger', 'Synchronizing Panel'],
      },
      {
        slug: 'machine-3d-printer-fdm',
        category: 'Mesin 3D Printer',
        name: 'GENVAR Fab3D Carbon-Composite CoreXY',
        functionSummary: 'Pencetakan prototipe fungsional PA-CF/PEEK dengan ruang pemanas tertutup 90°C.',
        primaryMaterials: 'Extruded Aluminum Frame, Hardened Steel Nozzle, PEI Plate',
        powerKw: 1.4,
        estCostIdr: 38000000,
        maintenanceInterval: 'Kalibrasi bed & pelumasan rel tiap 200 jam',
        safetyStandard: 'HEPA + Carbon Air Filter & Thermal Runaway Guard',
        componentsJson: ['CoreXY Motion Gantry', '500°C Direct-Drive Hotend', 'Active Heated Chamber', 'Filament Dryer Bay'],
      },
      {
        slug: 'machine-automation-conveyor',
        category: 'Mesin Otomasi',
        name: 'GENVAR VisionSort Modular Belt Conveyor',
        functionSummary: 'Penyortiran paket berbasis kamera visi industri dan aktuator pneumatik berkecepatan tinggi.',
        primaryMaterials: 'Extruded Aluminum Profile, Anti-Static PU Belt',
        powerKw: 2.2,
        estCostIdr: 72000000,
        maintenanceInterval: 'Penyetelan ketegangan sabuk & lensa kamera bulanan',
        safetyStandard: 'Emergency Pull-Cord & Finger Guarding',
        componentsJson: ['Brushless Drum Motor', 'Industrial Area-Scan Camera', 'Pneumatic Diverter', 'Modbus/OPC-UA PLC'],
      },
      {
        slug: 'machine-home-smart-composter',
        category: 'Mesin Rumah Tangga',
        name: 'GENVAR HomeEco Countertop Dehydrator',
        functionSummary: 'Pengeringan & pengurangan volume sisa dapur organik tanpa bau menggunakan karbon aktif.',
        primaryMaterials: 'ABS Flame-Retardant Housing, Ceramic Coated Bucket',
        powerKw: 0.45,
        estCostIdr: 4200000,
        maintenanceInterval: 'Ganti filter karbon aktif tiap 3–4 bulan',
        safetyStandard: 'SNI / IEC 60335 Thermal Fuse & Lid Interlock',
        componentsJson: ['Low-Torque Grinding Blade', 'PTC Ceramic Heater', 'Activated Carbon Cartridge', 'Humidity Sensor'],
      },
      {
        slug: 'machine-industrial-press',
        category: 'Mesin Industri',
        name: 'GENVAR HydroForm Servo Hydraulic Press 100T',
        functionSummary: 'Pembentukan pelat logam hemat energi menggunakan pompa servo variabel.',
        primaryMaterials: 'Forged Alloy Tie-Rods, Welded Stress-Relieved Frame',
        powerKw: 15.0,
        estCostIdr: 295000000,
        maintenanceInterval: 'Analisis oli hidrolik tiap 1.000 jam',
        safetyStandard: 'ISO 16092 Two-Hand Control + Safety Light Curtain',
        componentsJson: ['Servo Gear Pump', '100-Ton Main Cylinder', 'Optical Safety Curtain', 'Proportional Valve Block'],
      },
    ]);
  }

  // 3. Electronics Designs (Smartphone, Computer, Home Electronics, Components)
  const existingElectronics = await db.select().from(genvarElectronicsDesigns).limit(1);
  if (!existingElectronics.length) {
    await db.insert(genvarElectronicsDesigns).values([
      {
        slug: 'elec-smartphone-modular',
        category: 'A. Smartphone',
        name: 'GENVAR Phone X-Modular Concept',
        architecture: 'ARMv9 Octa-Core 4nm SoC + Modular Repairable Battery & Camera Bay',
        voltageV: 3.87,
        powerWatt: 12,
        pcbLayers: 10,
        componentsJson: ['50MP OIS Sensor', '5000 mAh Replaceable Li-Po', 'OLED LTPO 120Hz Panel', 'USB-C 3.2 PD Controller'],
        specsJson: { repairabilityTarget: 'Right-to-Repair Modular Screws', thermalChamber: 'Vapor Chamber Copper' },
      },
      {
        slug: 'elec-workstation-cad',
        category: 'B. Komputer & Workstation',
        name: 'GENVAR CAD-Station Pro S1',
        architecture: '16-Core Workstation CPU + PCIe 5.0 Dual-GPU Compute Node',
        voltageV: 12,
        powerWatt: 650,
        pcbLayers: 12,
        componentsJson: ['ECC DDR5 128GB', 'NVMe Gen5 RAID', '80+ Titanium 1000W PSU', 'Liquid Loop Coldplate'],
        specsJson: { purpose: '3D CAD, CFD & Finite Element Educational Simulation' },
      },
      {
        slug: 'elec-smart-inverter-ac',
        category: 'C. Elektronik Rumah Tangga',
        name: 'GENVAR EcoCool R32 Smart Inverter Unit',
        architecture: 'FOC BLDC Compressor Drive + IoT Energy Telemetry',
        voltageV: 220,
        powerWatt: 680,
        pcbLayers: 4,
        componentsJson: ['IPM 3-Phase Inverter Module', 'BLDC Fan Motor', 'EEV Electronic Expansion Valve', 'WiFi/Matter MCU'],
        specsJson: { refrigerant: 'R32 Low-GWP', seerTarget: 22.5 },
      },
      {
        slug: 'elec-component-foc-esc',
        category: 'D. Komponen Elektronik (PCB/MCU)',
        name: 'GENVAR-Drive 60V 100A FOC Motor Controller PCB',
        architecture: 'STM32G431 MCU + 3-Phase GaN/MOSFET Gate Driver + CAN-FD Bus',
        voltageV: 48,
        powerWatt: 4800,
        pcbLayers: 6,
        componentsJson: ['STM32G431CB', 'DRV8353 Gate Driver', '3x Half-Bridge 100V MOSFETs', 'Inline Shunt Current Amplifiers'],
        specsJson: { copperWeightOz: 3, isolation: 'CAN-FD Galvanic Isolator' },
      },
    ]);
  }

  // 4. Robotics Projects (10 Kategori)
  const existingRobotics = await db.select().from(genvarRoboticsProjects).limit(1);
  if (!existingRobotics.length) {
    await db.insert(genvarRoboticsProjects).values([
      {
        slug: 'robot-arm-6dof',
        category: 'Robot Industri',
        name: 'GENVAR Arm-6X Precision Cobot',
        dofCount: 6,
        actuatorType: 'Harmonic Drive Brushless Servo + Torque Sensors',
        sensorsJson: ['Joint Optical Encoders (18-bit)', 'Wrist 6-Axis Force/Torque Sensor', 'Stereo Depth Camera'],
        controllerStack: 'ROS2 Humble + EtherCAT 1kHz Real-Time Loop',
        payloadKg: 10,
        batteryWh: 0,
        statusLabel: 'Digital Kinematic Simulation',
        programmingNotes: 'Inverse kinematics damped least-squares solver dengan batas torsi aman ISO/TS 15066.',
      },
      {
        slug: 'robot-amr-warehouse',
        category: 'Robot Gudang',
        name: 'GENVAR Mover-AMR 500 Autonomous Logistics',
        dofCount: 2,
        actuatorType: 'Differential Hub Motors + Electric Lifting Column',
        sensorsJson: ['2D Safety LiDAR (360°)', '3D RGB-D Obstacle Camera', 'Wheel Odometry + IMU'],
        controllerStack: 'Nav2 SLAM Stack + Fleet MQTT',
        payloadKg: 500,
        batteryWh: 2400,
        statusLabel: 'Digital Kinematic Simulation',
        programmingNotes: 'LiDAR SLAM localization dengan emergency stop hardware PLd Cat 3.',
      },
      {
        slug: 'robot-agri-weeder',
        category: 'Robot Pertanian',
        name: 'GENVAR AgroBot Field Scout & Precision Weeder',
        dofCount: 4,
        actuatorType: '4WD In-Wheel Hub Motors + Delta Arm',
        sensorsJson: ['RTK-GPS Dual Antenna', 'Multispectral Crop Camera', 'Soil Moisture Probe'],
        controllerStack: 'Embedded Linux + Edge Vision Classifier',
        payloadKg: 35,
        batteryWh: 3200,
        statusLabel: 'Digital Concept / Simulation',
        programmingNotes: 'Identifikasi gulma berbasis visi komputer dan penyiangan mekanis tanpa herbisida berlebih.',
      },
      {
        slug: 'robot-rehab-exoskeleton',
        category: 'Robot Medis',
        name: 'GENVAR RehabAssist Lower-Limb Concept',
        dofCount: 4,
        actuatorType: 'Backdrivable Quasi-Direct Drive Actuators',
        sensorsJson: ['Hip/Knee Encoders', 'Insole Ground Reaction Force Sensors', 'Surface EMG (Non-Diagnostic)'],
        controllerStack: 'Impedance Control Loop (Safety Torque Limited)',
        payloadKg: 95,
        batteryWh: 600,
        statusLabel: 'Educational Biomedical Concept (Not Clinically Approved)',
        programmingNotes: 'Konsep asistensi fisioterapi; membutuhkan persetujuan uji klinis sebelum penggunaan pada pasien.',
      },
      {
        slug: 'robot-edu-rover',
        category: 'Robot Edukasi',
        name: 'GENVAR EduKit-M1 STEM Robotics Platform',
        dofCount: 4,
        actuatorType: 'Encoded DC Geared Motors + Smart Serial Servos',
        sensorsJson: ['Ultrasonic Array', 'IMU 9-Axis', 'Line Tracking IR', 'OpenCV Camera'],
        controllerStack: 'MicroPython / Arduino / ROS2 Bridge',
        payloadKg: 2.5,
        batteryWh: 74,
        statusLabel: 'Classroom Kit Design',
        programmingNotes: 'Dirancang untuk pelatihan PID, odometri, dan kontrol gerak dasar siswa & mahasiswa.',
      },
    ]);
  }

  // 5. Material Lab (11 Real Materials)
  const existingMaterials = await db.select().from(genvarMaterialCatalog).limit(1);
  if (!existingMaterials.length) {
    await db.insert(genvarMaterialCatalog).values([
      {
        slug: 'mat-steel-aisi4140',
        materialGroup: 'Logam',
        name: 'Baja Paduan AISI 4140 (Chromoly)',
        densityGCm3: 7.85,
        tensileMpa: 655,
        maxTempC: 480,
        thermalConductivity: 42.6,
        estCostIdrKg: 48000,
        sustainabilityNote: '100% dapat didaur ulang melalui tanur busur listrik.',
        applications: 'Poros penggerak, roda gigi beban tinggi, rangka mesin presisi.',
      },
      {
        slug: 'mat-alu-6061-t6',
        materialGroup: 'Logam',
        name: 'Aluminium 6061-T6 Aerospace Grade',
        densityGCm3: 2.7,
        tensileMpa: 310,
        maxTempC: 200,
        thermalConductivity: 167,
        estCostIdrKg: 92000,
        sustainabilityNote: 'Daur ulang aluminium menghemat hingga 95% energi peleburan primer.',
        applications: 'Sasis EV ringan, rangka drone, heatsink elektronik, struktur robotika.',
      },
      {
        slug: 'mat-copper-c11000',
        materialGroup: 'Logam',
        name: 'Tembaga Elektrolitik C11000 (ETP)',
        densityGCm3: 8.94,
        tensileMpa: 220,
        maxTempC: 350,
        thermalConductivity: 391,
        estCostIdrKg: 175000,
        sustainabilityNote: 'Konduktivitas listrik tinggi meminimalkan rugi daya I²R pada motor & busbar.',
        applications: 'Belitan stator motor EV, busbar baterai, PCB heavy-copper, penukar panas.',
      },
      {
        slug: 'mat-titanium-ti6al4v',
        materialGroup: 'Logam',
        name: 'Titanium Ti-6Al-4V (Grade 5)',
        densityGCm3: 4.43,
        tensileMpa: 950,
        maxTempC: 550,
        thermalConductivity: 6.7,
        estCostIdrKg: 980000,
        sustainabilityNote: 'Ketahanan korosi ekstrem memperpanjang umur komponen laut & dirgantara.',
        applications: 'Bracket kedirgantaraan sipil, komponen laut dalam, instrumen biomedis inert.',
      },
      {
        slug: 'mat-polymer-peek',
        materialGroup: 'Plastik Rekayasa',
        name: 'Polimer Rekayasa PEEK (Polyether Ether Ketone)',
        densityGCm3: 1.32,
        tensileMpa: 98,
        maxTempC: 250,
        thermalConductivity: 0.25,
        estCostIdrKg: 1850000,
        sustainabilityNote: 'Tahan suhu tinggi dan bahan kimia tanpa degradasi cepat.',
        applications: 'Insulator motor tegangan tinggi, bushing tanpa pelumas, komponen ruang vakum.',
      },
      {
        slug: 'mat-carbon-fiber-cfrp',
        materialGroup: 'Serat Karbon & Komposit',
        name: 'Serat Karbon Epoksi CFRP (T700 Woven)',
        densityGCm3: 1.58,
        tensileMpa: 1850,
        maxTempC: 180,
        thermalConductivity: 11,
        estCostIdrKg: 650000,
        sustainabilityNote: 'Pengurangan massa kendaraan langsung menurunkan konsumsi energi kWh/km.',
        applications: 'Monokok ringan, bilah turbin angin, lengan robot kecepatan tinggi, struktur satelit.',
      },
      {
        slug: 'mat-borosilicate-glass',
        materialGroup: 'Kaca & Keramik',
        name: 'Kaca Borosilikat & Keramik Alumina 99%',
        densityGCm3: 2.23,
        tensileMpa: 70,
        maxTempC: 500,
        thermalConductivity: 1.14,
        estCostIdrKg: 145000,
        sustainabilityNote: 'Inert secara kimiawi dan tahan kejutan termal.',
        applications: 'Lapisan pelindung sel surya, jendela reaktor lab, isolator tegangan tinggi.',
      },
      {
        slug: 'mat-lfp-cathode',
        materialGroup: 'Material Baterai & Ramah Lingkungan',
        name: 'Sel Baterai LiFePO4 (LFP) Bebas Kobalt',
        densityGCm3: 2.15,
        tensileMpa: 0,
        maxTempC: 60,
        thermalConductivity: 1.8,
        estCostIdrKg: 290000,
        sustainabilityNote: 'Bebas kobalt dan nikel, stabilitas termal tinggi, siklus hidup >3.500x.',
        applications: 'Bus listrik, penyimpanan energi PLTS (BESS), kendaraan niaga & mikrogrid.',
      },
    ]);
  }

  // 6. Invention Lab
  const existingInventions = await db.select().from(genvarInventions).limit(1);
  if (!existingInventions.length) {
    await db.insert(genvarInventions).values([
      {
        slug: 'inv-solar-desalination-membrane',
        category: 'Penemuan Lingkungan',
        title: 'Unit Desalinasi Membran Tenaga Surya Modular Pesisir',
        inventorName: 'Tim Riset Air Bersih PT GENVAR WORLD',
        conceptSummary: 'Konsep sistem desalinasi bertekanan rendah bertenaga panel surya 3 kWp dengan pemulihan energi tekanan (pressure exchanger).',
        workingPrinciple: 'Pompa DC brushless digerakkan MPPT surya; energi air buangan brine dipulihkan untuk menurunkan kebutuhan energi spesifik menjadi ~2.6 kWh/m³ (masih perlu uji lapangan jangka panjang).',
        lifecycleStage: 'SIMULATION',
        experimentLogsJson: [{ date: '2026-10-12', note: 'Simulasi keseimbangan massa & fluks membran selesai (Recovery rate 42%).' }],
        likesCount: 24,
      },
      {
        slug: 'inv-smart-microgrid-controller',
        category: 'Penemuan Energi',
        title: 'Pengontrol Beban Cerdas Rumah Tangga Surya-Baterai',
        inventorName: 'Lab Energi Terbarukan GENVAR',
        conceptSummary: 'Relay pemutus prioritas berbasis SoC baterai agar kulkas medis/rumah tangga tetap menyala saat pemadaman.',
        workingPrinciple: 'MCU memantau State-of-Charge BMS via CAN/RS485 dan secara bertahap memutus beban non-esensial saat SoC di bawah 25%.',
        lifecycleStage: 'PROTOTYPE',
        experimentLogsJson: [{ date: '2026-11-04', note: 'Uji benchtop pada beban 1.2 kW 48V berjalan sesuai batas proteksi arus.' }],
        likesCount: 19,
      },
    ]);
  }

  // 7. Engineering Academy Courses (with real Quiz!)
  const existingCourses = await db.select().from(genvarEngineeringCourses).limit(1);
  if (!existingCourses.length) {
    await db.insert(genvarEngineeringCourses).values([
      {
        slug: 'course-ev-powertrain-physics',
        fieldName: 'Teknik Kendaraan Listrik',
        title: 'Fisika Powertrain EV, Baterai & Manajemen Termal',
        level: 'Intermediate',
        durationMin: 60,
        summary: 'Pelajari perhitungan torsi roda, hambatan aerodinamika (CdA), rugi konversi inverter, serta hukum kekekalan energi dalam pengereman regeneratif.',
        modulesJson: [
          { title: '1. Gaya Hambat Gelinding & Aerodinamika', notes: 'F_total = m*g*Crr + 0.5*rho*Cd*A*v^2 + m*g*sin(theta).' },
          { title: '2. Efisiensi Motor & Baterai', notes: 'Mengapa sistem nyata selalu memiliki efisiensi < 100% dan tidak ada mesin gerak abadi.' },
          { title: '3. Pengereman Regeneratif', notes: 'Pemulihan sebagian energi kinetik saat deselerasi (umumnya 15%–30% pada siklus kota).' },
        ],
        quizJson: [
          {
            q: 'Mengapa kendaraan listrik tidak dapat menghasilkan energi listrik lebih besar daripada total energi yang masuk saat pengisian + gravitasi?',
            options: [
              'Karena hukum termodinamika & kekekalan energi (selalu ada rugi panas, gesekan, dan hambatan udara)',
              'Karena baterai hanya bekerja pada siang hari',
              'Karena motor listrik tidak menggunakan magnet',
            ],
            answerIndex: 0,
          },
          {
            q: 'Faktor mana yang paling dominan meningkatkan konsumsi energi EV pada kecepatan jalan tol tinggi (120 km/jam)?',
            options: [
              'Warna cat kendaraan',
              'Gaya hambat aerodinamika yang sebanding dengan kuadrat kecepatan (v²)',
              'Tekanan lampu depan LED',
            ],
            answerIndex: 1,
          },
          {
            q: 'Kimia baterai mana yang dikenal paling stabil secara termal dan bebas kobalt untuk bus listrik dan BESS?',
            options: [
              'LiFePO4 (LFP)',
              'Timbal Asam Terbuka',
              'Alkaline Sekali Pakai',
            ],
            answerIndex: 0,
          },
        ],
        passingScore: 70,
      },
      {
        slug: 'course-robotics-kinematics-safety',
        fieldName: 'Teknik Robotika & Otomasi',
        title: 'Dasar Kinematika Lengan Robot 6-DOF & Keselamatan Cobot',
        level: 'Beginner-Intermediate',
        durationMin: 50,
        summary: 'Memahami derajat kebebasan (DOF), encoder posisi, kendali torsi, dan standar keselamatan interaksi manusia-robot.',
        modulesJson: [
          { title: '1. Forward vs Inverse Kinematics', notes: 'Transformasi posisi sendi menuju pose end-effector 3D.' },
          { title: '2. Sensor & Loop Kendali Tertutup', notes: 'Peran encoder 18-bit, IMU, dan sensor gaya pergelangan.' },
          { title: '3. Standar Keselamatan Industri', notes: 'Pembatasan gaya & daya sesuai ISO/TS 15066 serta tombol E-Stop.' },
        ],
        quizJson: [
          {
            q: 'Apa fungsi utama sensor gaya/torsi 6-sumbu pada pergelangan lengan robot kolaboratif (Cobot)?',
            options: [
              'Mendeteksi tumbukan atau gaya kontak agar robot segera berhenti/mengalah demi keselamatan manusia',
              'Meningkatkan tegangan baterai hingga 10.000V',
              'Menggantikan kebutuhan rangka mekanis',
            ],
            answerIndex: 0,
          },
          {
            q: 'Berapa derajat kebebasan (DOF) minimum agar end-effector dapat mencapai posisi (X,Y,Z) dan orientasi (Roll,Pitch,Yaw) penuh di ruang 3D?',
            options: ['2 DOF', '4 DOF', '6 DOF'],
            answerIndex: 2,
          },
        ],
        passingScore: 70,
      },
    ]);
  }

  // 8. Marketplace Engineering
  const existingMkt = await db.select().from(genvarEngineeringMarketplace).limit(1);
  if (!existingMkt.length) {
    await db.insert(genvarEngineeringMarketplace).values([
      {
        slug: 'mkt-bldc-hub-5kw',
        category: 'Motor Listrik',
        name: 'Motor BLDC 72V 5kW High-Efficiency + Sine FOC Controller Kit',
        manufacturer: 'GENVAR Certified Powertrain Partner',
        specsSummary: 'Efisiensi puncak 91%, IP65, regeneratif CAN-bus support.',
        priceIdr: 8750000,
        stockStatus: 'Catalog Reference — Verifikasi Stok Sebelum Order',
        officialUrl: 'https://ptgenvarworld.id/catalog/bldc-5kw',
      },
      {
        slug: 'mkt-lfp-48v-100ah',
        category: 'Baterai & BMS',
        name: 'Modul Baterai LiFePO4 48V 100Ah (5.12 kWh) Smart CAN BMS',
        manufacturer: 'GENVAR Energy Storage Supply',
        specsSummary: '3.500+ siklus @ 80% DoD, proteksi over-temp & cell balancing aktif.',
        priceIdr: 14900000,
        stockStatus: 'Catalog Reference — Verifikasi Stok Sebelum Order',
        officialUrl: 'https://ptgenvarworld.id/catalog/lfp-48v-100ah',
      },
      {
        slug: 'mkt-esp32-industrial-plc',
        category: 'Mikrokontroler',
        name: 'Industrial IoT Controller (ESP32-S3 + RS485 Modbus + Isolated IO)',
        manufacturer: 'GENVAR Automation Supply',
        specsSummary: '8x Opto-isolated DI, 4x Relay DO, WiFi/BLE, DIN-Rail Mount.',
        priceIdr: 1450000,
        stockStatus: 'Tersedia di Katalog Mitra',
        officialUrl: 'https://ptgenvarworld.id/catalog/iot-plc',
      },
      {
        slug: 'mkt-lidar-2d-slam',
        category: 'Sensor & Robotika',
        name: '2D Scanning LiDAR 360° Range 25m (ROS2 Compatible)',
        manufacturer: 'GENVAR Robotics Components',
        specsSummary: 'Sample rate 16 kHz, resolusi sudut 0.22°, untuk AMR indoor.',
        priceIdr: 4250000,
        stockStatus: 'Tersedia di Katalog Mitra',
        officialUrl: 'https://ptgenvarworld.id/catalog/lidar-25m',
      },
    ]);
  }

  // 9. 5 Future Tech Centers Seed Data
  const existingSpace = await db.select().from(genvarSpacecraftProjects).limit(1);
  if (!existingSpace.length) {
    await db.insert(genvarSpacecraftProjects).values([
      {
        slug: 'space-nusantara-lv1-civilian',
        craftType: 'Roket Peluncur Satelit Sipil (Konsep Edukatif)',
        name: 'Nusantara LV-1 SmallSat Civilian Launcher',
        missionProfile: 'Peluncuran Satelit Iklim & Pemantauan Bencana ke Orbit LEO 550 km',
        propulsionType: 'LOX / Methalox Tahap-2 (Konsep Riset Sipil)',
        payloadLeoKg: 850,
        deltaVMs: 9350,
        lifecycleStage: 'DESIGN',
        safetyCompliance: 'HANYA UNTUK EKSPLORASI DAMAI & EDUKASI SIPIL — Tidak mengandung panduan senjata.',
        specsJson: { stages: 2, ispVacuumSec: 348, reusabilityGoal: 'First Stage Vertical Recovery Concept' },
      },
      {
        slug: 'space-orbital-lab-module',
        craftType: 'Stasiun Riset Orbit (Konsep)',
        name: 'GENVAR Microgravity Bio-Material Research Hab',
        missionProfile: 'Eksperimen material kristal dan fotografi pengamatan bumi jangka panjang',
        propulsionType: 'Hall-Effect Solar Electric Stationkeeping',
        payloadLeoKg: 4200,
        deltaVMs: 420,
        lifecycleStage: 'IDEA',
        safetyCompliance: 'Peaceful Scientific Research Station Concept (Non-Operasional)',
        specsJson: { solarArrayKw: 48, crewCapacity: 4 },
      },
    ]);
  }

  const existingSats = await db.select().from(genvarSatelliteProjects).limit(1);
  if (!existingSats.length) {
    await db.insert(genvarSatelliteProjects).values([
      {
        slug: 'sat-genbumi-eo-550',
        orbitRegime: 'Sun-Synchronous LEO 550 km',
        name: 'GENBUMI-EO1 Climate & Forest Watcher',
        purpose: 'Pemantauan tutupan hutan, titik panas kebakaran, & permukaan laut Nusantara.',
        massKg: 145,
        solarPowerW: 360,
        orbitalVelocityKms: 7.59,
        specsJson: { resolutionM: 4.5, bands: 'RGB + NIR + Thermal IR' },
      },
      {
        slug: 'sat-maritime-ais-comms',
        orbitRegime: 'Equatorial LEO 600 km',
        name: 'Nusantara-Net Maritime Relay MicroSat',
        purpose: 'Komunikasi darurat maritim, telemetri pelampung tsunami & pelayaran rakyat.',
        massKg: 88,
        solarPowerW: 210,
        orbitalVelocityKms: 7.56,
        specsJson: { band: 'S-Band / Ka-Band', coverage: 'Equatorial Archipelago' },
      },
    ]);
  }

  const existingEnergy = await db.select().from(genvarEnergyProjects).limit(1);
  if (!existingEnergy.length) {
    await db.insert(genvarEnergyProjects).values([
      {
        slug: 'energy-campus-solar-bess',
        energySource: 'Panel Surya Monokristalin + BESS LFP',
        name: 'PLTS Atap 500 kWp + BESS 1 MWh Microgrid Industri',
        capacityKw: 500,
        storageKwh: 1000,
        efficiencyPct: 21.8,
        estCo2SavedTonsYr: 580,
        lifecycleStage: 'SIMULATION',
        safetyNotes: 'Wajib proteksi anti-islanding, proteksi petir SPD Tipe 1+2, & SLO bersertifikat.',
        specsJson: { inverterTopology: 'String MPPT + Hybrid Grid-Forming' },
      },
      {
        slug: 'energy-green-hydrogen-electrolyzer',
        energySource: 'Hidrogen Hijau (Elektrolisis Air Bertenaga Surya)',
        name: 'Unit Elektroliser PEM 100 kW Konsep Penyimpanan Musiman',
        capacityKw: 100,
        storageKwh: 450,
        efficiencyPct: 66,
        estCo2SavedTonsYr: 92,
        lifecycleStage: 'DESIGN',
        safetyNotes: 'Penyimpanan H2 bertekanan tinggi membutuhkan detektor kebocoran, ventilasi ATEX, dan pengawasan ahli.',
        specsJson: { h2OutputKgHr: 1.9, storagePressureBar: 350 },
      },
    ]);
  }

  const existingCity = await db.select().from(genvarSmartCityProjects).limit(1);
  if (!existingCity.length) {
    await db.insert(genvarSmartCityProjects).values([
      {
        slug: 'city-nusantara-green-district',
        domainFocus: 'Transit Listrik + Gedung Hijau + Pengelolaan Air',
        name: 'Distrik Inovasi Hijau GENVAR Smart Block (10 km²)',
        districtAreaKm2: 10,
        targetPopulation: 65000,
        estPowerMw: 34,
        estWaterM3Day: 11200,
        lifecycleStage: 'SIMULATION',
        specsJson: { solarSharePct: 38, publicEvTransitPct: 75, rainwaterReusePct: 40 },
      },
    ]);
  }

  const existingMed = await db.select().from(genvarMedicalTechnologyProjects).limit(1);
  if (!existingMed.length) {
    await db.insert(genvarMedicalTechnologyProjects).values([
      {
        slug: 'med-isolated-vital-concept',
        deviceCategory: 'Alat Pemantauan Tanda Vital (Konsep Edukatif)',
        name: 'GENVAR VitalMonitor Telemetry Concept v1',
        intendedUse: 'Konsep riset & pendidikan teknik biomedis — BUKAN alat diagnosis klinis.',
        powerSpec: '5V DC Isolasi Galvanik IEC 60601-1',
        regulatoryNote: 'Konsep rekayasa semata. Tidak untuk diagnosis medis mandiri dan belum memiliki izin edar Kemenkes/FDA.',
        lifecycleStage: 'DESIGN',
        specsJson: { sensors: 'Optical SpO2 & Thermistor Reference Concept', isolationKv: 4 },
      },
      {
        slug: 'med-smart-wheelchair-assist',
        deviceCategory: 'Teknologi Aksesibilitas & Rehabilitasi',
        name: 'Kursi Roda Elektrik Pintar Anti-Terguling & Ramp Assist',
        intendedUse: 'Konsep mobilitas aksesibilitas penyandang disabilitas dengan rem regeneratif menanjak.',
        powerSpec: '24V 40Ah LFP Pack + Dual Hub Drive',
        regulatoryNote: 'Memerlukan uji beban struktural ISO 7176 & sertifikasi alat bantu medis sebelum produksi massal.',
        lifecycleStage: 'SIMULATION',
        specsJson: { maxInclineDeg: 14, rangeKm: 38 },
      },
    ]);
  }

  const existingAgri = await db.select().from(genvarAgriMachineryProjects).limit(1);
  if (!existingAgri.length) {
    await db.insert(genvarAgriMachineryProjects).values([
      {
        slug: 'agri-hybrid-tractor-g4',
        machineType: 'Traktor Pintar Hybrid & RTK Auto-Steer',
        name: 'GENVAR AgroTrac H40 Smart Field Tractor',
        fieldCapacityHaHr: 1.65,
        powertrain: 'Hybrid Diesel-Electric 40 kW + RTK GNSS Guidance',
        workingWidthM: 2.2,
        lifecycleStage: 'SIMULATION',
        specsJson: { soilCompactionReduction: '18% melalui jalur lintasan terencana' },
      },
      {
        slug: 'agri-compliant-spray-drone',
        machineType: 'Drone Pertanian Presisi (Kepatuhan Regulasi Sipil)',
        name: 'GENVAR AgroWing 25L Precision Nutrient Drone',
        fieldCapacityHaHr: 6.5,
        powertrain: '6-Rotor Brushless + Tangki Cairan 25 Liter',
        workingWidthM: 5.5,
        lifecycleStage: 'DESIGN',
        specsJson: { complianceNote: 'Ketinggian terbang <120m AGL & sertifikasi pilot drone pertanian resmi.' },
      },
    ]);
  }

  // 10. Unified Master Engineering Projects (with 7 lifecycle stages)
  const existingProjects = await db.select().from(genvarEngineeringProjects).limit(1);
  if (!existingProjects.length) {
    await db.insert(genvarEngineeringProjects).values([
      {
        projectCode: 'ENG-2026-001',
        centerSlug: 'engineering_world',
        category: 'Zero Emission Vehicle',
        title: 'Mobil Listrik Keluarga E-Nusantara (Konsep & Simulasi)',
        summary: 'Desain awal mobil listrik 5-penumpang dengan baterai LFP 82 kWh dan drag coefficient 0.22.',
        lifecycleStage: 'SIMULATION',
        isSimulationOnly: true,
        safetyReviewed: false,
        designSpecsJson: { batteryKwh: 82, motorKw: 220, estRangeKm: 495 },
        costEstimateIdr: 365000000,
        stageHistoryJson: [
          { stage: 'IDEA', at: '2026-09-10', note: 'Konsep awal EV nasional hemat biaya.' },
          { stage: 'DESIGN', at: '2026-10-02', note: 'Model 3D bodi aerodinamis dan sasis aluminium 6061 selesai.' },
          { stage: 'SIMULATION', at: '2026-11-12', note: 'Simulasi konsumsi energi 16.5 kWh/100km tercatat di Simulator.' },
        ],
        ownerName: 'PT GENVAR WORLD Engineering',
      },
      {
        projectCode: 'SPC-2026-002',
        centerSlug: 'spacecraft',
        category: 'Civilian Satellite',
        title: 'Satelit Pemantau Hutan & Cuaca GENBUMI-EO1',
        summary: 'Konsep mikrosatelit pengamatan bumi sipil untuk pemetaan iklim dan kebencanaan.',
        lifecycleStage: 'DESIGN',
        isSimulationOnly: true,
        safetyReviewed: false,
        designSpecsJson: { orbitKm: 550, massKg: 145, velocityKms: 7.59 },
        costEstimateIdr: 4500000000,
        stageHistoryJson: [
          { stage: 'IDEA', at: '2026-10-15', note: 'Kebutuhan data pengamatan hutan Nusantara secara real-time.' },
          { stage: 'DESIGN', at: '2026-11-18', note: 'Anggaran daya surya 360W dan muatan optik didefinisikan.' },
        ],
        ownerName: 'GENVAR Spacecraft Division',
      },
      {
        projectCode: 'ENG-2026-003',
        centerSlug: 'energy_lab',
        category: 'Renewable Energy',
        title: 'Mikrogrid PLTS 500 kWp + BESS 1 MWh Kawasan Industri',
        summary: 'Studi simulasi sistem PLTS atap dan baterai LFP dengan kontrol proteksi anti-islanding.',
        lifecycleStage: 'SIMULATION',
        isSimulationOnly: true,
        safetyReviewed: true,
        designSpecsJson: { peakKw: 500, storageKwh: 1000 },
        costEstimateIdr: 6800000000,
        stageHistoryJson: [
          { stage: 'IDEA', at: '2026-09-01', note: 'Optimasi energi siang hari kawasan industri.' },
          { stage: 'SIMULATION', at: '2026-11-05', note: 'Kurva beban harian & sizing inverter divalidasi secara digital.' },
        ],
        ownerName: 'GENVAR Energy Lab',
      },
    ]);
  }

  // 11. Future Technology Projects Index + Engineering Docs + Collaboration
  const existingFuture = await db.select().from(genvarFutureTechnologyProjects).limit(1);
  if (!existingFuture.length) {
    await db.insert(genvarFutureTechnologyProjects).values([
      {
        slug: 'ft-hub-spacecraft-eo1',
        centerKey: 'spacecraft',
        title: 'GENBUMI-EO1 Climate MicroSat',
        summary: 'Pemantauan atmosfer & bencana sipil berbasis orbit rendah.',
        lifecycleStage: 'DESIGN',
        statusBadge: 'Digital Concept / Civilian Simulation',
      },
      {
        slug: 'ft-hub-energy-bess',
        centerKey: 'energy_lab',
        title: '500 kWp Solar + 1 MWh LFP Microgrid',
        summary: 'Simulasi energi bersih industri sesuai hukum kekekalan energi.',
        lifecycleStage: 'SIMULATION',
        statusBadge: 'Digital Simulation',
      },
      {
        slug: 'ft-hub-city-green-district',
        centerKey: 'smart_city',
        title: 'GENVAR Smart Green District 10 km²',
        summary: 'Perencanaan daya listrik, air, & transportasi publik nol emisi.',
        lifecycleStage: 'SIMULATION',
        statusBadge: 'Urban Simulation Model',
      },
      {
        slug: 'ft-hub-med-rehab-concept',
        centerKey: 'medical_tech',
        title: 'Kursi Roda Pintar Aksesibilitas & Anti-Terguling',
        summary: 'Konsep alat bantu mobilitas; memerlukan uji klinis & izin edar resmi.',
        lifecycleStage: 'DESIGN',
        statusBadge: 'Concept (Non-Diagnostic / Pre-Clinical)',
      },
      {
        slug: 'ft-hub-agri-hybrid-tractor',
        centerKey: 'agri_machinery',
        title: 'Traktor Pintar Hybrid AgroTrac H40',
        summary: 'Simulasi kapasitas kerja 1.65 ha/jam dengan panduan GNSS RTK.',
        lifecycleStage: 'SIMULATION',
        statusBadge: 'Simulation Model',
      },
    ]);
  }

  const existingDocs = await db.select().from(genvarEngineeringDocuments).limit(1);
  if (!existingDocs.length) {
    await db.insert(genvarEngineeringDocuments).values([
      {
        docCode: 'DOC-ENG-001',
        centerSlug: 'engineering_world',
        title: 'Standar Keselamatan Rekayasa & Verifikasi Prototipe PT GENVAR WORLD',
        docType: 'Safety Standard',
        contentMd:
          '1. Seluruh kalkulator dan simulator di GENVAR ENGINEERING WORLD mematuhi hukum kekekalan energi (tidak ada mesin gerak abadi / free energy).\n2. Simulasi digital menggunakan asumsi teridealisasi dan tidak menggantikan pengujian fisik bersertifikat.\n3. Peralatan bertegangan tinggi, roket sipil, peralatan medis, dan konstruksi wajib melewati Professional Review oleh insinyur berlisensi serta regulasi pemerintah setempat.',
      },
    ]);
  }

  const existingCollab = await db.select().from(genvarEngineeringCollaborations).limit(1);
  if (!existingCollab.length) {
    await db.insert(genvarEngineeringCollaborations).values([
      {
        topicTitle: 'Riset Bersama: Sistem Irigasi Otomatis Tenaga Surya Petani Nusantara',
        centerSlug: 'agri_machinery',
        collabType: 'Open Engineering Collaboration',
        description: 'Mencari kontributor teknik elektro, hidrologi, dan IoT untuk merancang pengendali katup berbiaya hemat.',
        neededSkills: 'Embedded C, Solar MPPT, Hidrolika Pipa',
        organizerName: 'Tim Riset GENVAR Engineering',
        organizerEmail: 'engineering@ptgenvarworld.id',
        status: 'open',
      },
      {
        topicTitle: 'Kompetisi Desain Sasis Kendaraan Listrik Hemat Energi 2027',
        centerSlug: 'engineering_world',
        collabType: 'Engineering Contest',
        description: 'Tantangan optimasi massa dan aerodinamika menggunakan GENVAR 3D Design Studio & Simulator.',
        neededSkills: '3D CAD, Analisis Material Aluminium/CFRP',
        organizerName: 'GENVAR Engineering Academy',
        organizerEmail: 'academy@ptgenvarworld.id',
        status: 'open',
      },
    ]);
  }
}
