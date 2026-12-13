# RESO BENS TRADUCTION — version Web

Cette version est une application Web autonome, sans Android, Flutter, Firebase ni émulateur.

## Lancer l'application sur Windows avec VS Code

1. Décompressez `RESO_BENS_TRADUCTION_WEB.zip` dans un dossier de votre choix.
2. Ouvrez le dossier `RESO_BENS_TRADUCTION_WEB` dans VS Code.
3. Ouvrez `index.html`.
4. Faites un clic droit dans le fichier puis choisissez **Open with Live Server**.
5. Le site s'ouvre dans Edge ou Chrome. Pour arrêter Live Server, cliquez sur **Port: 5500** dans la barre d'état de VS Code.

## Fonctionnalités incluses

- Nouvelle interface inspirée du visuel 2 : thème bleu nuit/violet, version ordinateur horizontale et version téléphone verticale.
- Menu avec Traduction, Conversation simultanée, Groupe multilingue, Historique et Administration.
- Compteurs locaux de comptes créés et de session active dans ce navigateur (pas des statistiques globales en ligne).
- Aperçu d’administration et listes des comptes locaux.
- Profil local avec création et connexion sur le navigateur utilisé.
- Traduction de texte via l'API MyMemory (connexion Internet nécessaire).
- 15 langues disponibles.
- Dictée vocale via Web Speech API si le navigateur la prend en charge et si l'accès au microphone est autorisé.
- Lecture vocale via la synthèse vocale du navigateur.
- Copie du texte traduit.
- Conversations et messages locaux dans le navigateur.

## Limites importantes à connaître

- **Les modules Conversation simultanée, Groupe multilingue et Administration sont des maquettes d’interface à ce stade.** Les boutons de création de salle/groupe sont désactivés tant que le serveur partagé n’est pas construit.
- **Les profils et les messages sont locaux à ce navigateur et à cet appareil.** Ils ne sont pas envoyés à d'autres utilisateurs et ne se synchronisent pas entre appareils. Cette version ne contient pas de serveur de messagerie ni d'authentification cloud.
- Le mot de passe local est haché avec SHA-256 lorsque le navigateur fournit Web Crypto, mais cela ne remplace pas un système d'authentification sécurisé côté serveur. Ne réutilisez pas un mot de passe important.
- La traduction dépend de la disponibilité de MyMemory et de ses limites d'utilisation.
- La dictée vocale est mieux prise en charge par les versions récentes de Chrome et Edge. Selon le navigateur, le service de reconnaissance vocale peut nécessiter Internet.
- La lecture vocale utilise les voix installées dans le navigateur/système.
- Les données du navigateur peuvent être supprimées si l'utilisateur efface les données du site.

## Dépannage

- Si `py -m http.server 8080` n'est pas reconnu, installez Python ou utilisez une extension VS Code telle que Live Server.
- Si le port 8080 est déjà utilisé, lancez `py -m http.server 8081` puis ouvrez `http://localhost:8081`.
- Pour le microphone, autorisez l'accès lorsque le navigateur le demande. `localhost` est considéré comme un contexte sécurisé par les navigateurs modernes.
- Si la traduction ne répond pas, vérifiez la connexion Internet puis réessayez.

Cette archive est une application Web statique : aucun `flutter pub get`, ADB ou Android Studio n'est nécessaire.
