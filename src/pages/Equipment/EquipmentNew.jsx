import { Link, useNavigate } from "react-router-dom";

import BaseOperations2 from "../../Components/Body-Section/Bases/BaseOperations2";
import { useEquipmentCatalogs } from "../../hooks/useEquipmentCatalogs";
import EquipmentForm from "./EquipmentForm";
import "./Equipment.css";

/** Alta real de equipos con categoría, subcategoría, restricciones y estado inicial. */
export default function EquipmentNew() {
  const navigate = useNavigate();
  const {
    categorias,
    subcategorias,
    ubicaciones,
    cargando,
    error,
    recargar,
  } = useEquipmentCatalogs();

  const contenido = (
    <div className="equipment-page equipment-page--new">
      <div className="equipment-panel">
        <div className="equipment-panel__head">
          <div>
            <h3>Alta de equipo</h3>
            <p>
              Registra la placa física, su categoría y ubicación. Un equipo nuevo
              nace como <strong>Protegido</strong> por defecto; puedes activarlo
              cuando esté listo para asignarse.
            </p>
          </div>
        </div>

        {cargando && <p className="equipment-empty">Cargando catálogos…</p>}
        {error && <p className="equipment-error">{error}</p>}

        {!cargando && !error && (
          <EquipmentForm
            categorias={categorias}
            subcategorias={subcategorias}
            ubicaciones={ubicaciones}
            onCatalogsRefresh={recargar}
            onSaved={() => navigate("/equipment")}
            onCancel={() => navigate("/equipment")}
            amplio
          />
        )}

        {!cargando && (categorias.length === 0 || ubicaciones.length === 0) && (
          <p className="equipment-warning">
            Necesitas al menos una categoría y una ubicación. Puedes crearlas
            desde el botón “+” o en{" "}
            <Link to="/equipment/catalogs">Catálogos</Link>.
          </p>
        )}
      </div>

      <div>
        <Link to="/equipment" className="equipment-btn equipment-btn--ghost">
          ← Volver al inventario
        </Link>
      </div>
    </div>
  );

  return (
    <div className="mainContainer">
      <BaseOperations2 titulo="New Equipment" content={contenido} />
    </div>
  );
}
