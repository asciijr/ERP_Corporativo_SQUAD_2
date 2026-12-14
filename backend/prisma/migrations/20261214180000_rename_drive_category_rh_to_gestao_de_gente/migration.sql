-- A diretoria "RH" passou a se chamar "Gestão de Gente": migra os cards já cadastrados
UPDATE "DriveCard" SET "category" = 'GESTAO_DE_GENTE' WHERE "category" = 'RH';
