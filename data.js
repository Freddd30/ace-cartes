'use strict';
/* Données du glossaire. Format : [terme anglais, équivalent français, cas d'usage GCP].
   Pour ajouter un terme, ajoutez une ligne dans le bon domaine puis incrémentez
   VERSION dans service-worker.js. */

const DOMAINS = [
  { id: 'iam', label: 'IAM & Sécurité', short: 'IAM' },
  { id: 'compute', label: 'Compute & Kubernetes', short: 'Compute' },
  { id: 'network', label: 'Réseau VPC', short: 'Réseau' },
  { id: 'storage', label: 'Stockage & Bases de données', short: 'Données' },
  { id: 'ops', label: 'Opérations & Facturation', short: 'Ops' }
];

const RAW = {
  iam: [
    ['Principal', 'Compte principal (entité authentifiée)', 'Identité à qui l\'on accorde un accès : utilisateur, groupe, compte de service ou identité fédérée.'],
    ['Role', 'Rôle', 'Ensemble de permissions attribué à un principal. On n\'attribue jamais une permission seule.'],
    ['Basic roles', 'Rôles de base', 'Owner, Editor, Viewer : très larges, à éviter en production.'],
    ['Predefined roles', 'Rôles prédéfinis', 'Rôles fins gérés par Google, par exemple roles/storage.objectViewer. Le choix par défaut.'],
    ['Custom roles', 'Rôles personnalisés', 'Liste de permissions choisie par vous, quand les rôles prédéfinis en donnent trop.'],
    ['Allow policy (IAM policy)', 'Stratégie d\'autorisation', 'Liaisons principal + rôle posées sur une ressource et héritées par ses enfants.'],
    ['Principle of least privilege', 'Principe du moindre privilège', 'N\'accorder que les droits nécessaires, au niveau le plus bas possible de la hiérarchie.'],
    ['Resource hierarchy', 'Hiérarchie des ressources', 'Organisation > Dossiers > Projets > Ressources. Les droits se transmettent vers le bas.'],
    ['Service account', 'Compte de service', 'Identité d\'une application ou d\'une VM pour appeler les API Google Cloud.'],
    ['Service account impersonation', 'Emprunt d\'identité d\'un compte de service', 'Agir temporairement en tant que compte de service, sans télécharger de clé.'],
    ['Short-lived credentials', 'Identifiants éphémères', 'Jetons à durée limitée, plus sûrs que les clés de compte de service.'],
    ['Workload Identity Federation', 'Fédération d\'identité de charge de travail', 'Donner accès à une charge externe (AWS, Azure, GitHub Actions) sans clé.'],
    ['Workforce Identity Federation', 'Fédération d\'identité des employés', 'Connecter les employés via un fournisseur d\'identité externe, sans créer de comptes Google.'],
    ['Cloud Identity', 'Service de gestion des identités', 'Créer et administrer les utilisateurs et groupes de l\'organisation.'],
    ['Organization Policy Service', 'Service de règles d\'administration', 'Contraintes globales, par exemple interdire les IP externes. Il limite ce qui est possible, IAM dit qui peut agir.'],
    ['Cloud Audit Logs', 'Journaux d\'audit', 'Savoir qui a fait quoi, où et quand. Les journaux Admin Activity sont toujours actifs.'],
    ['Customer-managed encryption keys (CMEK)', 'Clés de chiffrement gérées par le client', 'Contrôler dans Cloud KMS les clés qui chiffrent vos données (rotation, désactivation).'],
    ['Secret Manager', 'Gestionnaire de secrets', 'Stocker et versionner mots de passe et clés d\'API au lieu de les mettre dans le code.'],
    ['Identity-Aware Proxy (IAP)', 'Proxy tenant compte de l\'identité', 'Accéder en SSH ou à une application web sans IP publique ni VPN.']
  ],
  compute: [
    ['Compute Engine', 'Machines virtuelles (IaaS)', 'Contrôle total de l\'OS : migration d\'applications existantes, logiciels spécifiques.'],
    ['Machine type', 'Type de machine', 'Choix vCPU / mémoire : familles générale, optimisée calcul ou mémoire, ou personnalisée.'],
    ['Spot VMs', 'VM Spot (préemptibles)', 'Forte remise pour des traitements par lots tolérant l\'interruption.'],
    ['Persistent Disk', 'Disque persistant', 'Stockage bloc durable attaché aux VM, zonal ou régional.'],
    ['Google Cloud Hyperdisk', 'Disque bloc haute performance', 'IOPS et débit réglables indépendamment de la capacité.'],
    ['Snapshot', 'Instantané', 'Sauvegarde incrémentielle d\'un disque, planifiable.'],
    ['Instance template', 'Modèle d\'instance', 'Configuration immuable réutilisée pour créer des VM identiques.'],
    ['Managed instance group (MIG)', 'Groupe d\'instances géré', 'Autoscaling, autoréparation et mises à jour progressives de VM identiques.'],
    ['OS Login', 'Connexion au système d\'exploitation via IAM', 'Gérer l\'accès SSH avec IAM plutôt qu\'avec des clés dans les métadonnées.'],
    ['VM Manager', 'Gestionnaire de VM', 'Appliquer les correctifs et inventorier les OS d\'un parc de VM.'],
    ['Google Kubernetes Engine (GKE)', 'Service Kubernetes géré', 'Orchestrer des applications conteneurisées complexes.'],
    ['GKE Autopilot', 'GKE en mode pilotage automatique', 'Google gère les nœuds ; vous payez essentiellement les ressources demandées par les pods.'],
    ['Node pool', 'Pool de nœuds', 'Groupe de nœuds de même configuration dans un cluster Standard (ex. nœuds GPU ou Spot).'],
    ['Pod', 'Pod (unité de déploiement)', 'Plus petite unité Kubernetes : un ou plusieurs conteneurs partageant réseau et stockage.'],
    ['Deployment', 'Déploiement', 'Gérer des réplicas sans état avec mises à jour progressives et retour arrière.'],
    ['StatefulSet', 'Ensemble avec état', 'Pods à identité et stockage stables, par exemple une base de données.'],
    ['Kubernetes Service', 'Service (point d\'accès stable)', 'Exposer des pods : ClusterIP interne, NodePort ou LoadBalancer.'],
    ['Horizontal Pod Autoscaler (HPA)', 'Autoscaling horizontal des pods', 'Ajouter ou retirer des pods selon le CPU ou d\'autres métriques.'],
    ['Cluster autoscaler', 'Autoscaling du cluster', 'Ajouter ou retirer des nœuds quand les pods ne peuvent pas être placés.'],
    ['kubectl', 'Client en ligne de commande Kubernetes', 'Inspecter et gérer les objets d\'un cluster. Accès via gcloud container clusters get-credentials.'],
    ['Artifact Registry', 'Registre d\'artefacts', 'Stocker images de conteneurs et paquets, avant déploiement sur GKE ou Cloud Run.'],
    ['Cloud Run', 'Conteneurs sans serveur', 'Exécuter un conteneur HTTP ou des jobs, avec mise à l\'échelle jusqu\'à zéro.'],
    ['Cloud Run functions', 'Fonctions sans serveur', 'Code court déclenché par un événement ou une requête HTTP.'],
    ['Eventarc', 'Routage d\'événements', 'Déclencher un service quand un événement survient, par exemple un fichier déposé dans un bucket.']
  ],
  network: [
    ['Virtual Private Cloud (VPC)', 'Réseau privé virtuel', 'Réseau global logique qui contient des sous-réseaux régionaux.'],
    ['Subnet', 'Sous-réseau', 'Plage d\'adresses IP dans une région. On peut l\'étendre, jamais la réduire.'],
    ['Auto mode vs custom mode VPC', 'VPC en mode automatique ou personnalisé', 'Auto : un sous-réseau par région. Custom : vous maîtrisez tout, recommandé en production.'],
    ['Firewall rule', 'Règle de pare-feu', 'Autoriser ou refuser du trafic par priorité (plus petit nombre = plus prioritaire). Ciblage par tags ou comptes de service.'],
    ['Cloud NGFW', 'Pare-feu nouvelle génération', 'Stratégies de pare-feu centralisées au niveau organisation, dossier ou réseau.'],
    ['Route', 'Route', 'Indique le prochain saut du trafic sortant d\'un réseau.'],
    ['Shared VPC', 'VPC partagé', 'Un projet hôte partage ses sous-réseaux avec des projets de service d\'une même organisation.'],
    ['VPC Network Peering', 'Appairage de réseaux VPC', 'Relier deux VPC en IP privées. Non transitif.'],
    ['Private Google Access', 'Accès privé à Google', 'Une VM sans IP externe atteint les API Google.'],
    ['Cloud NAT', 'Traduction d\'adresses réseau gérée', 'Sortie Internet pour des VM privées, sans connexions entrantes non sollicitées.'],
    ['Cloud DNS', 'DNS géré', 'Héberger des zones publiques ou privées.'],
    ['Cloud Load Balancing', 'Équilibrage de charge', 'Répartir le trafic : Application (HTTP/S) ou Network (TCP/UDP), externe ou interne.'],
    ['Health check', 'Vérification d\'état', 'Ne diriger le trafic que vers les instances saines et déclencher l\'autoréparation.'],
    ['Cloud VPN', 'VPN IPsec géré', 'Relier un site à un VPC de façon chiffrée via Internet. HA VPN pour la haute disponibilité.'],
    ['Cloud Interconnect', 'Interconnexion dédiée ou partenaire', 'Liaison privée à haut débit avec le datacenter, sans passer par l\'Internet public.'],
    ['Network Service Tiers', 'Niveaux de service réseau', 'Premium (réseau mondial de Google) ou Standard (moins cher, via Internet).'],
    ['Static external IP address', 'Adresse IP externe statique', 'Conserver la même IP publique ; une IP réservée inutilisée reste facturée.'],
    ['VPC Flow Logs', 'Journaux de flux VPC', 'Analyser le trafic réseau pour le dépannage et la sécurité.']
  ],
  storage: [
    ['Cloud Storage', 'Stockage d\'objets', 'Fichiers, sauvegardes, médias et sites statiques dans des buckets.'],
    ['Bucket', 'Compartiment de stockage', 'Conteneur d\'objets au nom unique au monde, avec un emplacement choisi à la création.'],
    ['Storage classes', 'Classes de stockage', 'Standard, Nearline (30 j), Coldline (90 j), Archive (365 j) : durée minimale de conservation.'],
    ['Object Lifecycle Management', 'Gestion du cycle de vie des objets', 'Changer de classe ou supprimer automatiquement selon l\'âge.'],
    ['Object Versioning', 'Versionnage des objets', 'Conserver les anciennes versions pour récupérer après suppression ou écrasement.'],
    ['Signed URL', 'URL signée', 'Accès temporaire à un objet sans compte Google.'],
    ['Uniform bucket-level access', 'Accès uniforme au niveau du bucket', 'Désactiver les ACL et gérer les droits uniquement avec IAM.'],
    ['Cloud SQL', 'Base relationnelle gérée', 'MySQL, PostgreSQL ou SQL Server pour une application classique.'],
    ['AlloyDB', 'Base compatible PostgreSQL haute performance', 'Charges PostgreSQL exigeantes, transactionnelles et analytiques.'],
    ['Spanner', 'Base relationnelle distribuée mondialement', 'Cohérence forte et mise à l\'échelle horizontale à l\'échelle mondiale.'],
    ['Firestore', 'Base documentaire NoSQL', 'Applications web et mobiles sans serveur, avec synchronisation.'],
    ['Bigtable', 'Base NoSQL à colonnes larges', 'Séries temporelles et IoT à très fort débit et faible latence.'],
    ['BigQuery', 'Entrepôt de données sans serveur', 'Analyse SQL de très grands volumes. --dry_run estime les octets lus.'],
    ['Memorystore', 'Cache en mémoire géré', 'Redis ou Valkey pour les sessions et le cache.'],
    ['Filestore', 'Partage de fichiers NFS géré', 'Système de fichiers partagé entre plusieurs VM ou pods.'],
    ['Pub/Sub', 'Messagerie publication / abonnement', 'Découpler des services et absorber des pics d\'événements.'],
    ['Dataflow', 'Traitement de données (Apache Beam)', 'Pipelines en flux ou par lots, sans gérer de serveurs.'],
    ['Storage Transfer Service', 'Service de transfert de données', 'Importer en ligne depuis S3, Azure, des fichiers sur site ou un autre bucket.']
  ],
  ops: [
    ['Project', 'Projet', 'Unité de base qui regroupe ressources, API, droits et facturation.'],
    ['Cloud Billing account', 'Compte de facturation', 'Moyen de paiement lié à un ou plusieurs projets.'],
    ['Budgets and alerts', 'Budgets et alertes', 'Être prévenu à des seuils de dépense. Un budget ne coupe pas les dépenses à lui seul.'],
    ['Billing export', 'Export de facturation', 'Envoyer le détail des coûts vers BigQuery pour l\'analyser.'],
    ['Quota', 'Quota', 'Limite d\'usage par projet ou région ; une hausse se demande dans la console.'],
    ['Committed use discounts (CUDs)', 'Remises sur engagement d\'utilisation', 'Réduction contre un engagement de 1 ou 3 ans pour une charge stable.'],
    ['Sustained use discounts (SUDs)', 'Remises proportionnelles à une utilisation soutenue', 'Remise automatique sur certaines familles de machines utilisées une grande partie du mois.'],
    ['Pricing Calculator', 'Simulateur de prix', 'Estimer le coût d\'une architecture avant de la déployer.'],
    ['Cloud Asset Inventory', 'Inventaire des ressources', 'Rechercher et exporter les ressources et stratégies IAM de l\'organisation.'],
    ['Google Cloud CLI (gcloud)', 'Interface en ligne de commande', 'Administrer et scripter. gcloud config set project choisit le projet actif.'],
    ['Cloud Shell', 'Terminal dans le navigateur', 'Environnement avec les outils préinstallés et 5 Go de répertoire personnel persistant.'],
    ['Infrastructure as Code (Terraform)', 'Infrastructure en tant que code', 'Décrire et versionner l\'infrastructure : terraform init, plan, apply.'],
    ['Cloud Monitoring', 'Supervision', 'Métriques, tableaux de bord, tests de disponibilité et alertes.'],
    ['Alerting policy', 'Règle d\'alerte', 'Condition sur une métrique qui notifie un canal (e-mail, Pub/Sub, etc.).'],
    ['Ops Agent', 'Agent d\'exploitation', 'Collecter journaux et métriques système (dont la mémoire) depuis les VM.'],
    ['Cloud Logging', 'Journalisation', 'Centraliser, filtrer et conserver les journaux.'],
    ['Log sink', 'Récepteur de journaux', 'Exporter des journaux vers Cloud Storage, BigQuery ou Pub/Sub.'],
    ['Cloud Trace', 'Traçage des requêtes', 'Localiser la latence entre microservices.'],
    ['Cloud Profiler', 'Profileur', 'Trouver le code qui consomme CPU et mémoire en production.'],
    ['Personalized Service Health', 'État personnalisé des services', 'Voir les incidents Google Cloud qui touchent vos projets.'],
    ['Active Assist', 'Recommandations automatiques', 'Suggestions de coût, sécurité et performance (VM inactives, droits excessifs).']
  ]
};

const TERMS = DOMAINS.flatMap(d =>
  RAW[d.id].map(([en, fr, use]) => ({ id: d.id + ':' + en, domain: d.id, en, fr, use }))
);
