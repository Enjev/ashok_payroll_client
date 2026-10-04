import React from "react";
import Icon from "@ant-design/icons";
import { ReactComponent as MachineSvg } from "../../../assets/work-mode/machine.svg";
import { ReactComponent as CleaningSvg } from "../../../assets/work-mode/cleaning.svg";

// The two mode icons live as plain SVG files in assets/work-mode so they can be swapped without
// touching code. Whatever the file draws, it is sized to the text and takes the button's colour.
export const MachineIcon: React.FC = () => <Icon component={MachineSvg} className="work-mode-icon" />;
export const LabourerIcon: React.FC = () => <Icon component={CleaningSvg} className="work-mode-icon" />;
