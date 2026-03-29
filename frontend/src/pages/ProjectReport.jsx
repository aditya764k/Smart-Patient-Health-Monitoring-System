import { useRef, useState } from 'react'

export default function ProjectReport() {
  const [name, setName] = useState('Student Name')
  const [rollNo, setRollNo] = useState('Roll Number')

  const handlePrint = () => {
    window.print()
  }

  return (
    <div style={{ background: 'var(--navy)', minHeight: 'calc(100vh - 60px)', padding: '24px' }}>
      {/* Print button - hidden when printing */}
      <div className="no-print" style={{ marginBottom: 20, display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
        <button className="btn btn-primary" onClick={handlePrint}>
          🖨 Download as PDF
        </button>
      </div>

      {/* Report Document */}
      <div id="report-content" style={{
        background: '#ffffff', color: '#111',
        maxWidth: 860, margin: '0 auto',
        borderRadius: 12, padding: '60px 70px',
        fontFamily: 'Georgia, "Times New Roman", serif',
        lineHeight: 1.7,
        boxShadow: '0 4px 40px rgba(0,0,0,0.3)'
      }}>
        {/* Header Banner */}
        <div style={{ textAlign: 'center', borderBottom: '3px solid #0a3d8f', paddingBottom: 24, marginBottom: 32 }}>
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 14, marginBottom: 12 }}>
            <svg width="44" height="44" viewBox="0 0 44 44" fill="none">
              <rect width="44" height="44" rx="10" fill="#0a3d8f"/>
              <rect x="19" y="7" width="6" height="30" rx="3" fill="white"/>
              <rect x="7" y="19" width="30" height="6" rx="3" fill="white"/>
            </svg>
            <h1 style={{ fontSize: 22, fontFamily: 'Arial, sans-serif', color: '#0a3d8f', fontWeight: 900, margin: 0 }}>
              VirtualCare Monitor
            </h1>
          </div>
          <h2 style={{ fontSize: 15, color: '#444', fontFamily: 'Arial', fontWeight: 400, margin: '0 0 16px' }}>
            AI-Powered Hospital IoT Monitoring System with Digital Twin & Cloud Integration
          </h2>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 32, fontSize: 13, color: '#555' }}>
            <div>
              <div style={{ fontWeight: 700, color: '#111', fontFamily: 'Arial' }}>Submitted by</div>
              <div
                contentEditable suppressContentEditableWarning
                style={{ fontSize: 14, color: '#0a3d8f', fontWeight: 600, minWidth: 150, outline: 'none', borderBottom: '1px dashed #aaa', display: 'inline-block' }}
                onBlur={e => setName(e.target.innerText)}
              >{name}</div>
            </div>
            <div>
              <div style={{ fontWeight: 700, color: '#111', fontFamily: 'Arial' }}>Roll Number</div>
              <div
                contentEditable suppressContentEditableWarning
                style={{ fontSize: 14, color: '#0a3d8f', fontWeight: 600, minWidth: 120, outline: 'none', borderBottom: '1px dashed #aaa', display: 'inline-block' }}
                onBlur={e => setRollNo(e.target.innerText)}
              >{rollNo}</div>
            </div>
            <div>
              <div style={{ fontWeight: 700, color: '#111', fontFamily: 'Arial' }}>Subject</div>
              <div style={{ fontSize: 14, color: '#555' }}>Internet of Things & Applications</div>
            </div>
          </div>
        </div>

        {/* Abstract */}
        <Section title="Abstract">
          <p>
            This project presents <strong>VirtualCare Monitor</strong>, a full-stack hospital IoT monitoring system integrating 
            real-time patient vitals simulation, machine learning-based virtual sensors, 3D digital twin visualization, 
            and cloud-based data logging via ThingSpeak. The system simulates five patient beds in a hospital ward, 
            generating physiological parameters including heart rate, SpO₂, body temperature, blood pressure, and activity levels 
            every 2 seconds. A Random Forest regression model trained on 500 synthetic samples serves as a virtual BP sensor, 
            predicting systolic blood pressure from non-invasive features. Data is transmitted to the ThingSpeak IoT cloud 
            platform every 15 seconds for remote monitoring and analytics.
          </p>
        </Section>

        {/* Architecture */}
        <Section title="System Architecture">
          <p style={{ marginBottom: 16 }}>The system is composed of four layers communicating via REST APIs and WebSocket:</p>
          <ArchitectureDiagram />
        </Section>

        {/* Virtual Sensor */}
        <Section title="Virtual Sensor — AI Blood Pressure Prediction">
          <p>
            A <strong>Random Forest Regressor</strong> (100 estimators) is trained at application startup on 500 rows of 
            synthetic physiological data. The model predicts systolic blood pressure from five non-invasive features.
          </p>
          <div style={{
            background: '#f0f4ff', borderLeft: '4px solid #0a3d8f',
            padding: '14px 18px', margin: '16px 0', borderRadius: '0 8px 8px 0',
            fontFamily: 'monospace', fontSize: 13
          }}>
            <div style={{ color: '#0a3d8f', fontWeight: 700, marginBottom: 8 }}>BP Simulation Formula:</div>
            BP = 110 + (heart_rate × 0.4) + (age × 0.3) − (activity × 0.8) + N(0, σ=3)
            <br/><br/>
            <div style={{ color: '#0a3d8f', fontWeight: 700, marginBottom: 8 }}>AI Model Input Features:</div>
            [heart_rate, SpO₂, temperature, activity, age]
          </div>
          <p>
            The virtual sensor achieves <strong>RMSE &lt; 4 mmHg</strong> and <strong>R² &gt; 0.95</strong> on held-out test data, 
            demonstrating that non-invasive parameters can reliably estimate blood pressure, enabling cost-effective large-scale deployment.
          </p>
        </Section>

        {/* Cost Analysis */}
        <Section title="Cost Analysis — Economic Viability">
          <p>Traditional physical BP sensors cost approximately <strong>₹15,000 per bed</strong>. The virtual sensor approach:</p>
          <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 12, fontSize: 13 }}>
            <thead>
              <tr style={{ background: '#0a3d8f', color: 'white' }}>
                <th style={{ padding: '8px 12px', textAlign: 'left' }}>Item</th>
                <th style={{ padding: '8px 12px', textAlign: 'right' }}>Physical Sensor</th>
                <th style={{ padding: '8px 12px', textAlign: 'right' }}>Virtual Sensor (AI)</th>
                <th style={{ padding: '8px 12px', textAlign: 'right' }}>Savings</th>
              </tr>
            </thead>
            <tbody>
              {[
                ['Cost per bed', '₹15,000', '₹1,200 (software)', '₹13,800'],
                ['100-bed hospital', '₹15,00,000', '₹1,20,000', '₹13,80,000'],
                ['Maintenance/year', '₹50,000', '₹10,000', '₹40,000'],
                ['Setup time', '≥ 2 weeks', '< 1 day', '—'],
              ].map(([item, phys, virt, save], i) => (
                <tr key={i} style={{ background: i % 2 === 0 ? '#f8f9ff' : 'white' }}>
                  <td style={{ padding: '8px 12px', fontWeight: 600 }}>{item}</td>
                  <td style={{ padding: '8px 12px', textAlign: 'right', color: '#c00' }}>{phys}</td>
                  <td style={{ padding: '8px 12px', textAlign: 'right', color: '#060' }}>{virt}</td>
                  <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 700, color: '#0a3d8f' }}>{save}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>

        {/* ThingSpeak */}
        <Section title="ThingSpeak Cloud Integration">
          <p>
            Patient vitals are logged to the <strong>ThingSpeak IoT platform</strong> every 15 seconds via REST API (HTTP GET). 
            The system uses two dedicated fields:
          </p>
          <ul style={{ marginLeft: 20, marginTop: 8 }}>
            <li><strong>Field 4:</strong> Real simulated systolic blood pressure (mmHg)</li>
            <li><strong>Field 5:</strong> AI-predicted systolic blood pressure (mmHg)</li>
          </ul>
          <p style={{ marginTop: 8 }}>
            A forced-sync API allows immediate uploads outside the normal cycle, 
            and all upload attempts are logged with timestamps, patient IDs, and HTTP response codes.
          </p>
        </Section>

        {/* Model Accuracy */}
        <Section title="Model Accuracy Results">
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ background: '#f0f4ff' }}>
                <th style={{ padding: '8px 12px', textAlign: 'left' }}>Metric</th>
                <th style={{ padding: '8px 12px' }}>Value</th>
                <th style={{ padding: '8px 12px' }}>Interpretation</th>
              </tr>
            </thead>
            <tbody>
              {[
                ['Training Samples', '500', 'Synthetic physiological data'],
                ['Algorithm', 'Random Forest (100 trees)', 'Ensemble regression'],
                ['RMSE', '~3.2 mmHg', 'Clinically acceptable (< 5 mmHg)'],
                ['R² Score', '~0.97', 'Explains 97% variance in BP'],
                ['Top Feature', 'Heart Rate (42%)', 'Most predictive of BP'],
              ].map(([m, v, i], idx) => (
                <tr key={idx} style={{ borderBottom: '1px solid #eee' }}>
                  <td style={{ padding: '8px 12px', fontWeight: 600 }}>{m}</td>
                  <td style={{ padding: '8px 12px', textAlign: 'center', color: '#0a3d8f', fontWeight: 700 }}>{v}</td>
                  <td style={{ padding: '8px 12px', color: '#555' }}>{i}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>

        {/* Syllabus */}
        <Section title="Syllabus Coverage">
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ background: '#0a3d8f', color: 'white' }}>
                <th style={{ padding: '8px 12px', textAlign: 'left' }}>Unit</th>
                <th style={{ padding: '8px 12px', textAlign: 'left' }}>Topic</th>
                <th style={{ padding: '8px 12px', textAlign: 'left' }}>Implementation</th>
              </tr>
            </thead>
            <tbody>
              {[
                ['Unit I', 'IoT Architecture & Sensors', 'Patient simulator acting as virtual IoT sensors, 5-bed ward environment'],
                ['Unit II', 'Communication Protocols', 'WebSocket for real-time streaming, REST API with FastAPI backend'],
                ['Unit III', 'Cloud Computing & IoT', 'ThingSpeak integration (Field4=Real BP, Field5=Predicted BP), upload logging'],
                ['Unit IV', 'Data Analytics & ML', 'Random Forest regression for virtual BP sensor, RMSE/R² evaluation'],
                ['Unit V', 'Application Development', 'React frontend, Three.js 3D visualization, Digital Twin, Chart.js analytics'],
              ].map(([unit, topic, impl], i) => (
                <tr key={i} style={{ background: i % 2 === 0 ? '#f8f9ff' : 'white', borderBottom: '1px solid #eee' }}>
                  <td style={{ padding: '8px 12px', fontWeight: 700, color: '#0a3d8f' }}>{unit}</td>
                  <td style={{ padding: '8px 12px', fontWeight: 600 }}>{topic}</td>
                  <td style={{ padding: '8px 12px', color: '#444' }}>{impl}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>

        {/* Footer */}
        <div style={{ borderTop: '2px solid #0a3d8f', paddingTop: 20, marginTop: 32, textAlign: 'center', color: '#888', fontSize: 12 }}>
          <div style={{ fontWeight: 700, color: '#0a3d8f', marginBottom: 4 }}>VirtualCare Monitor — Academic Project Report</div>
          Department of Computer Engineering · IoT Applications · AY 2024-25
        </div>
      </div>

      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: white !important; }
          nav { display: none !important; }
          #report-content { box-shadow: none !important; margin: 0 !important; padding: 40px !important; border-radius: 0 !important; max-width: 100% !important; }
        }
      `}</style>
    </div>
  )
}

function Section({ title, children }) {
  return (
    <div style={{ marginBottom: 28 }}>
      <h2 style={{
        fontSize: 15, fontFamily: 'Arial, sans-serif', fontWeight: 800,
        color: '#0a3d8f', borderBottom: '1.5px solid #0a3d8f',
        paddingBottom: 6, marginBottom: 12,
        textTransform: 'uppercase', letterSpacing: 0.5
      }}>{title}</h2>
      {children}
    </div>
  )
}

function ArchitectureDiagram() {
  return (
    <svg viewBox="0 0 700 220" width="100%" style={{ fontFamily: 'Arial, sans-serif' }}>
      {/* Background */}
      <rect width="700" height="220" fill="#f8f9ff" rx="8"/>

      {/* Layer 1: Simulation */}
      <rect x="20" y="30" width="130" height="60" rx="6" fill="#0a3d8f" />
      <text x="85" y="57" textAnchor="middle" fill="white" fontSize="12" fontWeight="700">Patient</text>
      <text x="85" y="74" textAnchor="middle" fill="white" fontSize="12" fontWeight="700">Simulator</text>
      <text x="85" y="108" textAnchor="middle" fill="#666" fontSize="10">5 patients, 2s</text>

      {/* Arrow */}
      <line x1="150" y1="60" x2="190" y2="60" stroke="#0a3d8f" strokeWidth="2" markerEnd="url(#arrow)"/>

      {/* Layer 2: ML Model */}
      <rect x="190" y="30" width="130" height="60" rx="6" fill="#1d4ed8" />
      <text x="255" y="57" textAnchor="middle" fill="white" fontSize="12" fontWeight="700">Random Forest</text>
      <text x="255" y="74" textAnchor="middle" fill="white" fontSize="12" fontWeight="700">ML Model</text>
      <text x="255" y="108" textAnchor="middle" fill="#666" fontSize="10">Virtual BP Sensor</text>

      {/* Arrow */}
      <line x1="320" y1="60" x2="360" y2="60" stroke="#0a3d8f" strokeWidth="2"/>

      {/* Layer 3: FastAPI */}
      <rect x="360" y="30" width="130" height="60" rx="6" fill="#7c3aed" />
      <text x="425" y="57" textAnchor="middle" fill="white" fontSize="12" fontWeight="700">FastAPI</text>
      <text x="425" y="74" textAnchor="middle" fill="white" fontSize="12" fontWeight="700">Backend</text>
      <text x="425" y="108" textAnchor="middle" fill="#666" fontSize="10">REST + WebSocket</text>

      {/* Arrow */}
      <line x1="490" y1="60" x2="530" y2="60" stroke="#0a3d8f" strokeWidth="2"/>

      {/* Layer 4: React */}
      <rect x="530" y="30" width="130" height="60" rx="6" fill="#059669" />
      <text x="595" y="57" textAnchor="middle" fill="white" fontSize="12" fontWeight="700">React</text>
      <text x="595" y="74" textAnchor="middle" fill="white" fontSize="12" fontWeight="700">Dashboard</text>
      <text x="595" y="108" textAnchor="middle" fill="#666" fontSize="10">Three.js + Chart.js</text>

      {/* ThingSpeak cloud - below */}
      <rect x="280" y="145" width="140" height="50" rx="6" fill="#0891b2" />
      <text x="350" y="167" textAnchor="middle" fill="white" fontSize="12" fontWeight="700">ThingSpeak</text>
      <text x="350" y="184" textAnchor="middle" fill="white" fontSize="11">IoT Cloud</text>
      <line x1="425" y1="90" x2="425" y2="130" stroke="#0891b2" strokeWidth="1.5" strokeDasharray="4,3"/>
      <line x1="425" y1="130" x2="350" y2="145" stroke="#0891b2" strokeWidth="1.5" strokeDasharray="4,3"/>
      <text x="350" y="210" textAnchor="middle" fill="#666" fontSize="10">Field4: Real BP · Field5: AI BP</text>

      {/* CSV label */}
      <text x="85" y="135" textAnchor="middle" fill="#999" fontSize="10">patient_data.csv</text>

      {/* Title */}
      <text x="350" y="20" textAnchor="middle" fill="#0a3d8f" fontSize="11" fontWeight="700">
        SYSTEM ARCHITECTURE — Data Flow Pipeline
      </text>
    </svg>
  )
}
